import type { CollectionAfterChangeHook } from 'payload'

import { gradeLabel } from '../components/admissions/applicationVariants'
import { buildAdmissionPdf } from '../lib/admissionPdf'
import { getFormRecipients } from '../lib/formRecipients'

/**
 * Emails for every admission application and every admissions enquiry (replaces `notifyLead`
 * for these two collections only; other lead forms keep LEAD_NOTIFY_TO).
 *
 *  1. To the list set in admin (Forms > Form notifications; env/code default if empty), with the parent(s) on CC and Reply-To set to the parent, so
 *     "Reply All" reaches the family. Applications carry the filled form as a PDF.
 *  2. A SEPARATE "[Copy]" email to the managers copy list, no parent CC: parents never see those addresses.
 *
 * Never throws: the record is already saved, a mail failure is only logged.
 */

const isEmail = (v: unknown): v is string => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const str = (v: unknown) => (v == null ? '' : String(v).trim())

const shortCampus = (c: string) =>
  /bisrate|early years/i.test(c) ? 'Early Years Campus' : /vatican|primary and/i.test(c) ? 'Primary and Middle School Campus' : c

/** Safe file-name part from a child's name. */
const fileName = (name: string) => name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'Child'

type Row = [string, string]

function applicationRows(doc: Record<string, unknown>): Row[] {
  const person = (p: 'father' | 'mother') => {
    const name = [doc[`${p}FirstName`], doc[`${p}MiddleName`], doc[`${p}LastName`]].map(str).filter(Boolean).join(' ')
    const contact = [doc[`${p}Mobile`], doc[`${p}Email`]].map(str).filter(Boolean).join(', ')
    return [name, contact].filter(Boolean).join(' (') + (name && contact ? ')' : '')
  }
  const rows: Row[] = [
    ['Child', str(doc.studentName)],
    ['Year applying to', doc.gradeApplyingTo ? gradeLabel(str(doc.gradeApplyingTo)) : ''],
    ['Campus', shortCampus(str(doc.preferredCampus))],
    ['Date of birth', str(doc.dateOfBirth)],
    ['Current year level', doc.currentGrade ? gradeLabel(str(doc.currentGrade)) : ''],
    ['Previous school', str(doc.previousSchool)],
    ['Father', person('father')],
    ['Mother', person('mother')],
    ['Contact first', str(doc.primaryContact)],
    ['Heard about us', str(doc.heardAbout)],
  ]
  return rows.filter((r) => r[1])
}

function inquiryRows(doc: Record<string, unknown>): Row[] {
  const rows: Row[] = [
    ['Name', str(doc.parentName)],
    ['Email', str(doc.email)],
    ['Phone', str(doc.phone)],
    ["Child's age", str(doc.childAge)],
    ['Year applying for', str(doc.childGrade)],
    ['Message', str(doc.message)],
  ]
  return rows.filter((r) => r[1])
}

export const notifyAdmission =
  (kind: 'application' | 'inquiry'): CollectionAfterChangeHook =>
  async ({ doc, operation, req }) => {
    if (operation !== 'create') return doc
    const log = req.payload.logger
    const d = doc as Record<string, unknown>

    try {
      const isApp = kind === 'application'
      const base = (process.env.NEXT_PUBLIC_SERVER_URL || '').replace(/\/$/, '')
      const adminUrl = `${base}/admin/collections/${isApp ? 'admission-applications' : 'admissions-inquiries'}/${doc.id}`

      const parentEmails = [
        ...new Set(
          (isApp ? [d.fatherEmail, d.motherEmail] : [d.email]).filter(isEmail).map((e) => e.trim().toLowerCase()),
        ),
      ]
      const rows = isApp ? applicationRows(d) : inquiryRows(d)

      const who = isApp ? str(d.studentName) || 'Unknown' : str(d.parentName) || 'Unknown'
      const subject = isApp
        ? `New registration: ${who}${d.gradeApplyingTo ? `, ${gradeLabel(str(d.gradeApplyingTo))}` : ''}${d.preferredCampus ? `, ${shortCampus(str(d.preferredCampus))}` : ''}`
        : `New admissions enquiry: ${who}`

      const alert = 'Please reply to this family promptly. They are copied on this email, so Reply All reaches them.'
      const intro = isApp
        ? 'Thank you for applying to Nucleus International Schools. This is a copy of the application we received. The filled form is attached as a PDF.'
        : 'Thank you for contacting Nucleus International Schools. This is a copy of the message we received.'

      const text =
        `${alert}\n\n${intro}\n\n` +
        rows.map(([l, v]) => `${l}: ${v}`).join('\n') +
        `\n\nFor school staff: open in admin: ${adminUrl}`
      const html =
        `<div style="font-family:Arial,sans-serif;font-size:14px;color:#111;max-width:640px">` +
        `<p style="background:#fff4d6;border-left:4px solid #E0A93B;padding:10px 14px;margin:0 0 16px"><strong>${esc(alert)}</strong></p>` +
        `<p style="margin:0 0 16px">${esc(intro)}</p>` +
        `<table style="border-collapse:collapse;font-size:14px">` +
        rows
          .map(
            ([l, v]) =>
              `<tr><td style="padding:4px 16px 4px 0;color:#555;vertical-align:top;white-space:nowrap"><strong>${esc(l)}</strong></td><td style="padding:4px 0">${esc(v).replace(/\n/g, '<br>')}</td></tr>`,
          )
          .join('') +
        `</table>` +
        `<p style="margin-top:18px;font-size:13px;color:#555">For school staff: <a href="${esc(adminUrl)}" style="color:#11024d">open in admin</a></p>` +
        `</div>`

      let attachments: { filename: string; content: Buffer; contentType: string }[] | undefined
      if (isApp) {
        try {
          const pdf = await buildAdmissionPdf(d)
          attachments = [
            {
              filename: `Nucleus-Application-${fileName(who)}.pdf`,
              content: Buffer.from(pdf),
              contentType: 'application/pdf',
            },
          ]
        } catch (err) {
          log.error(`[notifyAdmission] PDF failed, sending without it: ${(err as Error)?.message ?? err}`)
        }
      }

      const replyTo = parentEmails[0]
      const send = async (label: string, opts: Parameters<typeof req.payload.sendEmail>[0]) => {
        try {
          await req.payload.sendEmail(opts)
          log.info(
            `[notifyAdmission] sent ${label} for ${kind} ${doc.id}${attachments ? ` with ${attachments[0].filename} (${attachments[0].content.length} bytes)` : ''}`,
          )
        } catch (err) {
          log.error(`[notifyAdmission] ${label} email failed: ${(err as Error)?.message ?? err}`)
        }
      }

      // Each campus's admissions team gets only its own registrations; managers still get every one.
      const isEarlyYears = isApp && /bisrate|early years/i.test(str(d.preferredCampus))
      const rec = await getFormRecipients(
        req.payload,
        isApp ? (isEarlyYears ? 'registration-early-years' : 'registration') : 'admissions-enquiry',
      )
      await send('admissions email', {
        to: rec.to.join(', '),
        cc: parentEmails.length ? parentEmails : undefined,
        replyTo,
        subject,
        text,
        html,
        attachments,
      })
      // Separate message: no parent CC, so parents never see the managers' addresses.
      if (rec.managers.length) {
        await send('managers copy', {
          to: rec.managers.join(', '),
          replyTo,
          subject: `[Copy] ${subject}`,
          text,
          html,
          attachments,
        })
      }
    } catch (err) {
      log.error(`[notifyAdmission] failed for ${kind}: ${(err as Error)?.message ?? err}`)
    }

    return doc
  }
