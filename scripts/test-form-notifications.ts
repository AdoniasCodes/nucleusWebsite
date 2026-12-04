/**
 * End-to-end check of form email routing against whatever DATABASE_URI points at (the PROD DB
 * locally!). Refuses to run if SMTP is configured. Wraps payload.sendEmail to print each message,
 * creates one record per form type (careers with a real PDF CV, path in TEST_CV_PDF), asserts
 * recipients come from the "Form notifications" global, edits the global to prove the next
 * submission follows it, restores it, and DELETES every test record.
 *   SMTP_HOST= SMTP_USER= SMTP_PASS= TEST_CV_PDF=/path/cv.pdf pnpm exec tsx scripts/test-form-notifications.ts
 */
import 'dotenv/config'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { getPayload } from 'payload'
import config from '../src/payload.config'

assert.ok(!process.env.SMTP_HOST, 'SMTP is configured: refusing to send real email')
const pdfPath = process.env.TEST_CV_PDF
assert.ok(pdfPath && fs.existsSync(pdfPath), 'set TEST_CV_PDF to a real PDF')
const pdf = fs.readFileSync(pdfPath)

const payload = await getPayload({ config })
let sent: Record<string, any>[] = []
const orig = payload.sendEmail.bind(payload)
payload.sendEmail = (async (o: Record<string, any>) => {
  sent.push(o)
  const att = (o.attachments as { filename: string; content: Buffer }[] | undefined)?.map((a) => `${a.filename} (${a.content.length} bytes)`)
  console.log(`MAIL to=${JSON.stringify(o.to)} cc=${JSON.stringify(o.cc)} replyTo=${JSON.stringify(o.replyTo)} subject=${JSON.stringify(o.subject)} attachments=${JSON.stringify(att)}`)
  return orig(o as never)
}) as typeof payload.sendEmail

const before = await payload.findGlobal({ slug: 'form-notifications', depth: 0 }) as any
const strip = (a: any[]) => JSON.parse(JSON.stringify(a ?? [], (k, v) => (k === 'id' ? undefined : v)))
const original = { routes: strip(before.routes), managersCopy: strip(before.managersCopy) }
const MANAGERS = 'nigussienathan@gmail.com, yonasendale57@gmail.com'

const created: { collection: string; id: string | number }[] = []
const make = async (collection: string, data: Record<string, unknown>, extra: Record<string, unknown> = {}) => {
  sent = []
  const doc = (await payload.create({ collection: collection as never, data: data as never, overrideAccess: true, ...extra })) as { id: string | number }
  created.push({ collection, id: doc.id })
  return { doc, mails: sent.slice() as Record<string, any>[] }
}
const pair = (m: Record<string, any>[], to: string, label: string) => {
  assert.equal(m.length, 2, `${label}: two emails`)
  assert.equal(m[0].to, to, `${label}: main To`)
  assert.equal(m[1].to, MANAGERS, `${label}: managers To`)
  assert.equal(m[1].cc, undefined, `${label}: no CC on managers copy`)
  assert.ok(m[1].subject.startsWith('[Copy] '), `${label}: [Copy] prefix`)
  assert.equal(m[1].subject, `[Copy] ${m[0].subject}`)
}

try {
  const app = await make('admission-applications', {
    studentName: 'ZZ Test Child', childFirstName: 'ZZ', childLastName: 'Test', gradeApplyingTo: 'Year 5',
    preferredCampus: 'Cambridge Primary and Lower Secondary Campus (Vatican)', fatherFirstName: 'Test',
    fatherEmail: 'test-father@example.com', motherEmail: 'not-an-email', fatherIdType: 'passport', fatherPassport: 'X1',
    hasAllergies: true, allergyDetails: 'test', docPhotos: true, declarationName: 'Test Parent', applicationDate: '2026-12-01',
  })
  pair(app.mails, 'melatnucleus@gmail.com', 'registration')
  assert.deepEqual(app.mails[0].cc, ['test-father@example.com'])
  assert.equal(app.mails[0].attachments[0].filename, 'Nucleus-Application-ZZ-Test-Child.pdf')
  assert.match(app.mails[0].text, /Reply All reaches them/)
  assert.equal(app.mails[1].attachments.length, 1)

  // Early Years registrations go ONLY to the Early Years list; managers still get their copy.
  const ey = await make('admission-applications', {
    studentName: 'ZZ Test Early', childFirstName: 'ZZ', childLastName: 'Early', gradeApplyingTo: 'Early Year 1',
    preferredCampus: 'Early Years Campus (South African Campus, Bisrate Gebriel)', fatherFirstName: 'Test',
    fatherEmail: 'test-father@example.com', fatherIdType: 'passport', fatherPassport: 'X1',
    docPhotos: true, declarationName: 'Test Parent', applicationDate: '2026-12-03',
  })
  pair(ey.mails, 'sabafiresew@gmail.com', 'registration early years')

  const inq = await make('admissions-inquiries', { parentName: 'ZZ Test Parent', email: 'test-inquiry@example.com', message: 'hello' })
  pair(inq.mails, 'melatnucleus@gmail.com', 'enquiry')
  assert.deepEqual(inq.mails[0].cc, ['test-inquiry@example.com'])
  assert.equal(inq.mails[0].subject, 'New admissions enquiry: ZZ Test Parent')
  const inqEy = await make('admissions-inquiries', { parentName: 'ZZ Test Parent EY', email: 'test-inquiry@example.com', preferredCampus: 'Early Years Campus (Bisrate Gabriel)' })
  pair(inqEy.mails, 'sabafiresew@gmail.com', 'enquiry early years')
  assert.equal(inqEy.mails[0].subject, 'New admissions enquiry: ZZ Test Parent EY, Early Years Campus')
  const inqP = await make('admissions-inquiries', { parentName: 'ZZ Test Parent P', email: 'test-inquiry@example.com', preferredCampus: 'Primary and Middle School Campus (Vatican)' })
  pair(inqP.mails, 'melatnucleus@gmail.com', 'enquiry primary (all-campus row)')

  // Tours: each campus has its own row; a tour with no campus has no row and falls back.
  const tourV = await make('tour-bookings', { parentName: 'ZZ Test Tour V', email: 'zz-tour@example.com', preferredCampus: 'Primary and Middle School Campus (Vatican)' })
  pair(tourV.mails, 'jordiworku16@gmail.com', 'tour vatican')
  assert.match(tourV.mails[0].text, /Campus: Primary and Middle School Campus \(Vatican\)/)
  const tourE = await make('tour-bookings', { parentName: 'ZZ Test Tour E', email: 'zz-tour@example.com', preferredCampus: 'Early Years Campus (Bisrate Gabriel)' })
  pair(tourE.mails, 'sabafiresew@gmail.com', 'tour early years')

  // Forms with an empty list fall back to LEAD_NOTIFY_TO (or the code default).
  const leadTo = process.env.LEAD_NOTIFY_TO || 'info@nucleusinternationalschoolsystem.com'
  const tour = await make('tour-bookings', { parentName: 'ZZ Test Tour', email: 'zz-tour@example.com', preferredDate: '2026-12-10' })
  pair(tour.mails, leadTo, 'tour')
  assert.equal(tour.mails[0].cc, undefined)
  assert.equal(tour.mails[0].replyTo, 'zz-tour@example.com')
  const camp = await make('summer-camp-registrations', { parentName: 'ZZ Test Camp', email: 'zz-camp@example.com' })
  pair(camp.mails, leadTo, 'camp')
  const test = await make('testimonials', { quote: 'ZZ test quote', authorName: 'ZZ Test Author', status: 'pending', source: 'website', consent: true })
  pair(test.mails, leadTo, 'testimonial')

  // Careers: real PDF as the CV, created first, exactly like the server action.
  sent = []
  const cv = await payload.create({
    collection: 'career-cvs', overrideAccess: true, data: { applicantName: 'ZZ Test Applicant' },
    file: { data: pdf, mimetype: 'application/pdf', name: 'ZZ-Test-Applicant-CV.pdf', size: pdf.length },
  })
  created.push({ collection: 'career-cvs', id: cv.id })
  const car = await make('career-applications', {
    fullName: 'ZZ Test Applicant', email: 'zz-applicant@example.com', phone: '+251900000000', yearsExperience: '5',
    position: 'other', otherPosition: 'ZZ Test Role', positionLabel: 'ZZ Test Role', message: 'ZZ cover note for the test application.', cv: cv.id, sourcePage: '/careers',
  })
  pair(car.mails, 'meaza.abzaw@gmail.com, meaza.m@nucints.com', 'career')
  const c = car.mails[0]
  assert.equal(c.subject, 'New job application: ZZ Test Applicant, ZZ Test Role')
  assert.equal(c.replyTo, 'zz-applicant@example.com')
  assert.match(c.text, /^Please review and reply to the applicant\./)
  for (const f of ['ZZ Test Applicant', 'zz-applicant@example.com', '+251900000000', 'ZZ Test Role', 'ZZ cover note', '/careers']) assert.ok(c.text.includes(f), `career text has ${f}`)
  assert.equal(c.attachments.length, 1)
  assert.equal(c.attachments[0].content.length, pdf.length, 'attached CV size equals the uploaded file')
  assert.ok(c.attachments[0].content.equals(pdf), 'attached CV bytes identical')
  assert.equal(car.mails[1].attachments.length, 1)

  // Change the global: the very next submission must follow it.
  await payload.updateGlobal({
    slug: 'form-notifications',
    data: { routes: [...original.routes, { form: 'tour-booking', recipients: [{ email: 'zz-temp@example.com', name: 'Temp', department: 'Test' }] }], managersCopy: original.managersCopy },
  })
  const tour2 = await make('tour-bookings', { parentName: 'ZZ Test Tour 2', email: 'zz-tour2@example.com' })
  assert.equal(tour2.mails[0].to, 'zz-temp@example.com', 'next submission uses the edited global')
  console.log('ASSERTIONS PASSED')
} finally {
  await payload.updateGlobal({ slug: 'form-notifications', data: original as never })
  for (const { collection, id } of created.reverse()) {
    await payload.delete({ collection: collection as never, id, overrideAccess: true }).catch((e) => console.log('delete failed', collection, id, e.message))
  }
  const left: Record<string, unknown> = {}
  for (const [col, field] of [['admission-applications', 'studentName'], ['admissions-inquiries', 'parentName'], ['tour-bookings', 'parentName'], ['summer-camp-registrations', 'parentName'], ['testimonials', 'authorName'], ['career-applications', 'fullName'], ['career-cvs', 'applicantName']] as const) {
    left[col] = (await payload.find({ collection: col as never, where: { [field]: { like: 'ZZ Test' } } as never, overrideAccess: true })).totalDocs
  }
  console.log('leftovers:', JSON.stringify(left))
  const after = await payload.findGlobal({ slug: 'form-notifications', depth: 0 }) as any
  assert.deepEqual({ routes: strip(after.routes), managersCopy: strip(after.managersCopy) }, original, 'global restored')
  console.log('global restored')
}
process.exit(0)
