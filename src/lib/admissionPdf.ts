import fs from 'node:fs/promises'
import path from 'node:path'
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'

import { gradeLabel } from '../components/admissions/applicationVariants'
import { DOCUMENT_CHECKS, ID_TYPES } from './applicationRules'

/**
 * Draws a submitted admission application onto the school's own designed form
 * (src/assets/admission-form-template.pdf, 5 A4 pages from Illustrator) and adds an
 * "Additional details" page for answers the printed form has no slot for. Old rows render too:
 * anything missing is simply left blank.
 *
 * Coordinates below are in points measured from the TOP-left of the page (like a screen); `Y()`
 * converts. Box positions were measured off the template; label positions come from
 * `pdftotext -bbox-layout`. Reads files through process.cwd(), and next.config.ts lists
 * src/assets in outputFileTracingIncludes so they ship with the serverless bundle.
 */

type Doc = Record<string, unknown>
type Box = [x: number, y: number, w: number, h: number]

const PAGE_H = 842.25
const Y = (top: number) => PAGE_H - top
const NAVY = rgb(0x11 / 255, 0x02 / 255, 0x4d / 255)
const INK = rgb(0.063, 0.059, 0.051) // the template's own label colour
const WHITE = rgb(1, 1, 1)
const RULE = rgb(0.82, 0.85, 0.9)

const ASSETS = path.join(process.cwd(), 'src', 'assets')
let cache: { tpl: Buffer; regular: Buffer; medium: Buffer; semi: Buffer } | undefined
async function assets() {
  cache ??= {
    tpl: await fs.readFile(path.join(ASSETS, 'admission-form-template.pdf')),
    regular: await fs.readFile(path.join(ASSETS, 'fonts', 'Jost-Regular.ttf')),
    medium: await fs.readFile(path.join(ASSETS, 'fonts', 'Jost-Medium.ttf')),
    semi: await fs.readFile(path.join(ASSETS, 'fonts', 'Jost-SemiBold.ttf')),
  }
  return cache
}

const str = (v: unknown) => (v == null ? '' : String(v).trim())
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const longDate = (iso: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : iso
}
const yes = (v: unknown) => (v === true ? 'Yes' : v === false ? 'No' : '')
const sanitise = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')

/** Greedy word wrap; a single over-long word is hard-split so nothing can overflow its box. */
function wrap(font: PDFFont, text: string, size: number, maxW: number): string[] {
  const lines: string[] = []
  for (const para of text.split(/\n/)) {
    let line = ''
    for (const word of para.split(/\s+/).filter(Boolean)) {
      let w = word
      while (font.widthOfTextAtSize(w, size) > maxW && w.length > 1) {
        let n = w.length - 1
        while (n > 1 && font.widthOfTextAtSize(w.slice(0, n), size) > maxW) n--
        if (line) lines.push(line)
        line = ''
        lines.push(w.slice(0, n))
        w = w.slice(n)
      }
      const next = line ? `${line} ${w}` : w
      if (font.widthOfTextAtSize(next, size) <= maxW) line = next
      else {
        if (line) lines.push(line)
        line = w
      }
    }
    lines.push(line)
  }
  return lines
}

export async function buildAdmissionPdf(app: Doc): Promise<Uint8Array> {
  const a = await assets()
  const src = await PDFDocument.load(a.tpl)
  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  // Page 4 is copied a second time as the base of the "Additional details" page (header + footer only).
  const pages = await pdf.copyPages(src, [0, 1, 2, 3, 4, 3])
  pages.forEach((p) => pdf.addPage(p))
  const regular = await pdf.embedFont(a.regular, { subset: true })
  const medium = await pdf.embedFont(a.medium, { subset: true })
  const semi = await pdf.embedFont(a.semi, { subset: true })

  pdf.setTitle(`Admission application: ${str(app.studentName)}`)
  pdf.setProducer('Nucleus International Schools')

  /* ------------------------------------------------------------ primitives */
  const cover = (p: PDFPage, x: number, top: number, w: number, h: number) =>
    p.drawRectangle({ x, y: Y(top + h), width: w, height: h, color: WHITE })
  const draw = (p: PDFPage, font: PDFFont, s: string, x: number, baseTop: number, size: number, color = INK) =>
    p.drawText(sanitise(s), { x, y: Y(baseTop), size, font, color })

  /** Value inside a form box: one line, shrunk to fit; if it still cannot, wrapped on up to 3 lines. */
  const field = (p: PDFPage, [x, y, w, h]: Box, value: unknown) => {
    const s = sanitise(str(value))
    if (!s) return
    const maxW = w - 10
    let size = 10.5
    while (size > 7 && medium.widthOfTextAtSize(s, size) > maxW) size -= 0.5
    if (medium.widthOfTextAtSize(s, size) <= maxW) {
      draw(p, medium, s, x + 5, y + h / 2 + size * 0.34, size, NAVY)
      return
    }
    const maxLines = h > 40 ? 5 : 3
    const ls = Math.min(7, (h - 4) / maxLines)
    let lines = wrap(medium, s, ls, maxW)
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines)
      let last = lines[maxLines - 1]
      while (last.length > 1 && medium.widthOfTextAtSize(`${last}...`, ls) > maxW) last = last.slice(0, -1)
      lines[maxLines - 1] = `${last}...`
    }
    const lineH = ls * 1.12
    const top = y + (h - lineH * lines.length) / 2
    lines.forEach((l, i) => draw(p, medium, l, x + 5, top + lineH * i + ls * 0.85, ls, NAVY))
  }

  const tick = (p: PDFPage, [x, y, w, h]: Box) => {
    const t = { thickness: 1.8, color: NAVY, lineCap: 1 as const }
    p.drawLine({ start: { x: x + w * 0.22, y: Y(y + h * 0.52) }, end: { x: x + w * 0.43, y: Y(y + h * 0.76) }, ...t })
    p.drawLine({ start: { x: x + w * 0.43, y: Y(y + h * 0.76) }, end: { x: x + w * 0.8, y: Y(y + h * 0.24) }, ...t })
  }
  const yesNo = (p: PDFPage, v: unknown, yesBox: Box, noBox: Box) => {
    if (v === true) tick(p, yesBox)
    else if (v === false) tick(p, noBox)
  }

  /** Replace a template label: white box over the old text, new text in the label font/colour. */
  const relabel = (p: PDFPage, text: string, x: number, top: number, w: number) => {
    cover(p, x - 1, top + 0.3, w, 15.4)
    draw(p, regular, text, x, top + 11.4, 12.3)
  }

  /* ------------------------------------------------------ fix + footer, all pages */
  const footer = (p: PDFPage) => {
    cover(p, 38, 784, 205, 40)
    cover(p, 338, 784, 235, 40)
    const s = 6.2
    const left = ['Early Years Campus: Bisrate Gabriel, next to Adot Building', '+2519 47 50 09 92 / +2519 47 50 04 94']
    const right = [
      'Cambridge Primary and Lower Secondary Campus: behind the Vatican Embassy',
      '+2519 81 99 99 22 / +2519 81 99 99 33',
      'nucleusinternationalschoolsystem.com',
    ]
    left.forEach((l, i) => draw(p, medium, l, 48.2, 796 + i * 9, s, INK))
    right.forEach((l, i) => {
      const font = i === 2 ? semi : medium
      draw(p, font, l, 556.2 - font.widthOfTextAtSize(l, s), 796 + i * 9, s, INK)
    })
  }
  pages.forEach(footer)

  const [p1, p2, p3, p4, p5, p6] = pages

  /* --------------------------------------------------------------- page 1 */
  relabel(p1, 'Current Year Level', 73.3, 233.9, 150)
  relabel(p1, 'Year Applying to', 356.5, 237.7, 135)
  const dob = str(app.dateOfBirth)
  const dm = /^(\d{4})-(\d{2})-(\d{2})/.exec(dob)
  field(p1, [73, 204.5, 246, 24.5], app.previousSchool)
  field(p1, [356, 204.5, 153.5, 24.5], app.previousCurriculum)
  field(p1, [73, 256, 246, 24.5], app.currentGrade ? gradeLabel(str(app.currentGrade)) : '')
  field(p1, [356, 256, 153.5, 24.5], app.gradeApplyingTo ? gradeLabel(str(app.gradeApplyingTo)) : '')
  field(p1, [73, 307.5, 246, 24.5], longDate(str(app.applicationDate)))
  field(p1, [73, 390, 246, 24], app.childFirstName)
  field(p1, [356, 390, 153.5, 24], app.childMiddleName)
  field(p1, [73, 445, 246, 24], app.childLastName)
  if (app.gender === 'male') tick(p1, [398, 445.5, 24, 24])
  if (app.gender === 'female') tick(p1, [476.5, 445.5, 24.5, 24])
  field(p1, [150, 488, 166, 24.5], longDate(dob))
  if (dm) {
    field(p1, [73, 543.5, 52, 24.5], dm[1])
    field(p1, [146.5, 543.5, 52.5, 24.5], dm[2])
    field(p1, [220, 543.5, 52, 24.5], dm[3])
  }
  field(p1, [356, 550.5, 153.5, 24.5], app.placeOfBirth)
  field(p1, [73, 596.5, 246, 24], app.nationality)
  field(p1, [356, 597.5, 153.5, 24.5], app.citizenship)
  field(p1, [73, 653.5, 246.5, 24.5], app.motherTongue)
  field(p1, [356, 653.5, 204.5, 24.5], app.secondLanguage)
  field(p1, [73, 711, 246, 24], app.passportNumber)
  field(p1, [356, 711, 153.5, 24], app.primaryContact === 'both' ? 'Both parents' : app.primaryContact)

  /* ------------------------------------------------------- pages 2 and 3 */
  const parent = (p: PDFPage, who: 'father' | 'mother', lx: number, lw: number, rx: number, rw: number) => {
    relabel(p, 'Last Name', rx, 229.5, 100)
    const g = (k: string) => app[`${who}${k}`]
    const idType = str(g('IdType'))
    // Chosen ID goes in its own slot; older rows (no ID type) show whatever they have.
    const digital = idType === 'passport' ? '' : g('NationalId')
    const passport = idType === 'digital' ? '' : g('Passport')
    const passExp = idType === 'digital' ? '' : g('PassportExpiry')
    field(p, [lx, 204.5, lw, 24.5], g('Salutation'))
    field(p, [rx, 204.5, rw, 24.5], g('FirstName'))
    field(p, [lx, 256, lw, 24.5], g('MiddleName'))
    field(p, [rx, 256, rw, 24.5], g('LastName'))
    field(p, [lx, 307.5, lw, 24], g('Nationality'))
    field(p, [rx, 307.5, rw, 24], g('Occupation'))
    field(p, [lx, 358.5, lw, 24.5], passport)
    field(p, [rx, 358.5, rw, 24.5], longDate(str(passExp)))
    field(p, [lx, 409.5, lw, 24.5], digital)
    field(p, [rx, 409.5, rw, 24.5], g('EmergencyPhone'))
    field(p, [lx, 517.5, lw, 24.5], g('BusinessPhone'))
    field(p, [rx, 517.5, rw, 24.5], g('Mobile'))
    field(p, [lx, 570, lw, 24], g('WorkEmail'))
    field(p, [rx, 570, rw, 24], g('Email'))
  }
  parent(p2, 'father', 61.5, 210.5, 326.5, 204.5)
  parent(p3, 'mother', 72.5, 210, 337.5, 204)

  /* --------------------------------------------------------------- page 4 */
  const rowsY = { siblings: 191, staff: 271, health: 351, treat: 404, learn: 484, disab: 537, allergy: 617 }
  const yn = (key: keyof typeof rowsY, v: unknown) =>
    yesNo(p4, v, [99.5, rowsY[key], 24.5, 24.5], [233, rowsY[key], 24, 24.5])
  yn('siblings', app.hasSiblings)
  yn('staff', app.isStaffChild)
  yn('health', app.hasHealthConditions)
  yn('treat', app.needsTreatment)
  yn('learn', app.hasLearningNeeds)
  yn('disab', app.hasDisability)
  yn('allergy', app.hasAllergies)
  field(p4, [123, 652, 419.5, 25.5], app.allergyDetails)

  /* --------------------------------------------------------------- page 5 */
  field(p5, [72.5, 192.5, 204.5, 24.5], app.cat4Verbal)
  field(p5, [325.5, 192.5, 204.5, 24.5], app.cat4Quantitative)
  field(p5, [72.5, 245, 204.5, 24], app.cat4NonVerbal)
  field(p5, [325.5, 245, 204.5, 24], app.cat4Spatial)
  yesNo(p5, app.mediaConsent, [125, 345, 24.5, 24.5], [258, 345, 24.5, 24.5])
  yesNo(p5, app.parentsSeparated, [125, 424.5, 24.5, 24.5], [258, 424.5, 24.5, 24.5])
  yesNo(p5, app.transportInterest, [125, 522.5, 24.5, 24], [258, 522.5, 24.5, 24])
  field(p5, [72.5, 582.5, 226, 24.5], app.heardAbout)
  // Signature line: redraw with the typo fixed, then the typed name as the e-signature.
  cover(p5, 88, 712, 310, 28)
  draw(p5, regular, 'Signature:', 90, 731, 13.5)
  p5.drawLine({ start: { x: 163, y: Y(732) }, end: { x: 386, y: Y(732) }, thickness: 0.8, color: INK })
  const signer = str(app.declarationName)
  if (signer) {
    const date = longDate(str(app.applicationDate))
    const line = `Submitted online by ${signer}${date ? ` on ${date}` : ''}`
    let size = 9.5
    while (size > 6 && medium.widthOfTextAtSize(line, size) > 400) size -= 0.5
    draw(p5, medium, line, 165, 727.5, size, NAVY)
  }

  /* ------------------------------------------- page 6: Additional details */
  cover(p6, 40, 108, 520, 642)
  let cur = p6
  let top = 122
  const nextPage = async () => {
    const [extra] = await pdf.copyPages(src, [3])
    pdf.addPage(extra)
    cover(extra, 40, 108, 520, 642)
    footer(extra)
    cur = extra
    top = 122
  }
  const room = async (need: number) => {
    if (top + need > 745) await nextPage()
  }
  const heading = async (t: string, first = false) => {
    await room(40)
    if (!first) top += 8
    draw(cur, semi, t, 72, top + 14, 15, NAVY)
    cur.drawLine({ start: { x: 72, y: Y(top + 20) }, end: { x: 523, y: Y(top + 20) }, thickness: 1.2, color: NAVY })
    top += 30
  }
  const item = async (label: string, value: string, labelW = 150) => {
    const lines = wrap(medium, sanitise(value), 10, 451 - labelW)
    await room(lines.length * 13 + 6)
    draw(cur, regular, label, 72, top + 9, 9.5, rgb(0.33, 0.35, 0.42))
    lines.forEach((l, i) => draw(cur, medium, l, 72 + labelW, top + 9 + i * 13, 10, INK))
    top += lines.length * 13 + 5
    cur.drawLine({ start: { x: 72, y: Y(top - 1) }, end: { x: 523, y: Y(top - 1) }, thickness: 0.4, color: RULE })
  }
  const idLabel = (t: string) => ID_TYPES.find(([k]) => k === t)?.[1] ?? ''
  const idLine = (who: 'father' | 'mother') => {
    const t = str(app[`${who}IdType`])
    const num = t === 'passport' ? str(app[`${who}Passport`]) : t === 'digital' ? str(app[`${who}NationalId`]) : ''
    return t ? `${idLabel(t)}${num ? `: ${num}` : ''}` : ''
  }

  await heading('Additional details', true)
  draw(cur, regular, 'Answers that have no space on the printed form.', 72, top + 2, 9.5, rgb(0.33, 0.35, 0.42))
  top += 14

  const detail: [string, string][] = [
    ['Campus applied to', str(app.preferredCampus)],
    ['Father: ID given', idLine('father')],
    ['Mother: ID given', idLine('mother')],
    ['Sibling names and year groups', str(app.siblingDetails)],
    ['Health details', str(app.healthDetails)],
    ['Learning needs / disability details', str(app.learningNeedsDetails)],
    ['Allergy details', str(app.allergyDetails)],
    ['Parents separated or divorced', yes(app.parentsSeparated)],
    ['Interested in school transport', yes(app.transportInterest)],
    ['Photo / video consent given', yes(app.mediaConsent)],
  ]
  for (const [l, v] of detail) if (v) await item(l, v, 190)

  if (DOCUMENT_CHECKS.some(([k]) => typeof app[k] === 'boolean')) {
    await heading('Documents to bring')
    for (const [k, label] of DOCUMENT_CHECKS) {
      await room(18)
      const done = app[k] === true
      cur.drawRectangle({ x: 72, y: Y(top + 12), width: 11, height: 11, borderColor: NAVY, borderWidth: 1 })
      if (done) tick(cur, [72, top + 1, 11, 11])
      const ls = wrap(medium, sanitise(label), 10, 420)
      ls.forEach((l, i) => draw(cur, medium, l, 92, top + 9.5 + i * 13, 10, INK))
      top += Math.max(18, ls.length * 13 + 5)
    }
  }

  await heading('Declaration')
  if (signer) await item('Typed signature', signer)
  if (app.declarationAccepted === true) await item('Declaration', 'Accepted')
  await item('Submitted', longDate(str(app.applicationDate)) || 'Date not recorded')

  return pdf.save()
}
