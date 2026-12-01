/**
 * End-to-end check of the admission emails against whatever DATABASE_URI points at (the PROD DB
 * locally!). Refuses to run if SMTP is configured, so no real mail can leave. It wraps
 * payload.sendEmail to print every message (to, cc, replyTo, subject, attachments), creates one
 * application and one enquiry, asserts the two-email shape, then DELETES both test records.
 *   SMTP_HOST= SMTP_USER= SMTP_PASS= pnpm exec tsx scripts/test-admission-flow.ts
 */
import 'dotenv/config'
import assert from 'node:assert/strict'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { checkApplication } from '../src/lib/applicationRules'

assert.ok(!process.env.SMTP_HOST, 'SMTP is configured: refusing to send real email')

// Server-side rules: an empty submission fails on every required group, a complete one passes.
const empty = checkApplication(() => '')
for (const k of ['previousSchool', 'currentGrade', 'gender', 'placeOfBirth', 'nationality', 'citizenship', 'motherTongue', 'primaryContact', 'fatherIdType', 'motherOccupation', 'hasAllergies', 'docPhotos', 'declarationAccepted']) assert.ok(empty[k], `expected a rule for ${k}`)
assert.ok(checkApplication((k) => (k === 'primaryContact' ? 'Both parents' : ''))['primaryContact'], '"Both" must be rejected')

const payload = await getPayload({ config })
const sent: Record<string, unknown>[] = []
const orig = payload.sendEmail.bind(payload)
payload.sendEmail = (async (o: Record<string, unknown>) => {
  sent.push(o)
  const att = (o.attachments as { filename: string; content: Buffer }[] | undefined)?.map((a) => `${a.filename} (${a.content.length} bytes)`)
  console.log(`MAIL to=${JSON.stringify(o.to)} cc=${JSON.stringify(o.cc)} replyTo=${JSON.stringify(o.replyTo)} subject=${JSON.stringify(o.subject)} attachments=${JSON.stringify(att)}`)
  return orig(o as never)
}) as typeof payload.sendEmail

const app = await payload.create({
  collection: 'admission-applications',
  data: {
    studentName: 'ZZ Test Child',
    childFirstName: 'ZZ',
    childLastName: 'Test',
    gradeApplyingTo: 'Year 5',
    preferredCampus: 'Cambridge Primary and Lower Secondary Campus (Vatican)',
    fatherFirstName: 'Test',
    fatherEmail: 'test-father@example.com',
    motherEmail: 'not-an-email',
    fatherIdType: 'passport',
    fatherPassport: 'X1',
    hasAllergies: true,
    allergyDetails: 'test',
    docPhotos: true,
    declarationName: 'Test Parent',
    applicationDate: '2026-12-01',
  },
})
const inq = await payload.create({
  collection: 'admissions-inquiries',
  data: { parentName: 'ZZ Test Parent', email: 'test-inquiry@example.com', message: 'hello' },
})

try {
  assert.equal(sent.length, 4, 'two emails per record')
  const [a1, a2, i1, i2] = sent as Record<string, any>[]
  assert.equal(a1.to, 'melatnucleus@gmail.com')
  assert.deepEqual(a1.cc, ['test-father@example.com'], 'invalid mother email skipped')
  assert.equal(a1.replyTo, 'test-father@example.com')
  assert.match(a1.subject, /^New registration: ZZ Test Child, Year 5 \(ages 9/)
  assert.equal(a1.attachments[0].filename, 'Nucleus-Application-ZZ-Test-Child.pdf')
  assert.ok(a1.attachments[0].content.length > 10_000)
  assert.match(a1.text, /Reply All reaches them/)
  assert.equal(a2.to, 'nigussienathan@gmail.com, yonasendale57@gmail.com')
  assert.equal(a2.cc, undefined, 'managers email has no parent CC')
  assert.ok(a2.subject.startsWith('[Copy] New registration'))
  assert.ok(a2.attachments?.length === 1)
  assert.equal(i1.to, 'melatnucleus@gmail.com')
  assert.deepEqual(i1.cc, ['test-inquiry@example.com'])
  assert.equal(i1.subject, 'New admissions enquiry: ZZ Test Parent')
  assert.equal(i1.attachments, undefined)
  assert.ok(i2.subject.startsWith('[Copy] '))
  console.log('ASSERTIONS PASSED')
} finally {
  await payload.delete({ collection: 'admission-applications', id: app.id })
  await payload.delete({ collection: 'admissions-inquiries', id: inq.id })
  const left = await payload.find({ collection: 'admission-applications', where: { studentName: { equals: 'ZZ Test Child' } } })
  console.log('test records deleted; leftovers:', left.totalDocs)
}
process.exit(0)
