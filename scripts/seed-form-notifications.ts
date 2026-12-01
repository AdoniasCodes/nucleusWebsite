/**
 * Seeds the "Form notifications" global once. Idempotent: does nothing if it already has data.
 * Boots Payload WITHOUT PAYLOAD_SKIP_PUSH on purpose, so the new tables are pushed to the DB first.
 *   pnpm exec tsx scripts/seed-form-notifications.ts
 */
import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'

const payload = await getPayload({ config })
const g = (await payload.findGlobal({ slug: 'form-notifications', depth: 0 })) as { routes?: unknown[]; managersCopy?: unknown[] }
if (g.routes?.length || g.managersCopy?.length) {
  console.log('already has data, not touching it')
} else {
  const melat = [{ email: 'melatnucleus@gmail.com', name: 'Melat', department: 'Admissions' }]
  await payload.updateGlobal({
    slug: 'form-notifications',
    data: {
      routes: [
        { form: 'registration', recipients: melat },
        { form: 'admissions-enquiry', recipients: melat },
        { form: 'career-application', recipients: [{ email: 'meaza.abzaw@gmail.com', name: 'Meaza', department: 'HR' }] },
      ],
      managersCopy: [
        { email: 'nigussienathan@gmail.com', name: 'Nathan' },
        { email: 'yonasendale57@gmail.com', name: 'Yonas' },
      ],
    },
  })
  console.log('seeded')
}
console.log(JSON.stringify(await payload.findGlobal({ slug: 'form-notifications', depth: 0 }), null, 1))
process.exit(0)
