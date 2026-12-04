import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3'
import type { CollectionAfterChangeHook } from 'payload'

import { getFormRecipients, type FormKey } from '../lib/formRecipients'

/**
 * Emails the school when a public lead form is submitted (admissions inquiry or tour booking).
 * Wired as an `afterChange` hook so it fires no matter how the doc is created (website form,
 * REST/Local API, admin). It NEVER throws: the lead is already saved in the DB, so a mail
 * failure must not roll back the submission or surface an error to the parent; we just log it.
 *
 * Recipients come from the admin global "Form notifications" (see lib/formRecipients.ts), plus a
 * separate "[Copy]" email to the managers list for every form.
 *
 * Requires an email adapter to be configured in payload.config.ts (cPanel SMTP via the
 * SMTP_* env vars). With no adapter, Payload's default mock transport logs to the console.
 */

const FIELD_ORDER = [
  'authorName',
  'rating',
  'quote',
  'parentName',
  'fullName',
  'preferredCampus',
  'email',
  'phone',
  'childAge',
  'childGrade',
  'childYear',
  'positionLabel',
  'yearsExperience',
  'interest',
  'preferredDate',
  'preferredTime',
  'message',
  'notes',
  'sourcePage',
] as const

const LABELS: Record<string, string> = {
  authorName: 'Name',
  rating: 'Rating (out of 5)',
  quote: 'Testimonial',
  childYear: "Child's year",
  parentName: 'Parent name',
  fullName: 'Applicant',
  positionLabel: 'Position applied for',
  yearsExperience: 'Years of experience',
  preferredCampus: 'Campus',
  email: 'Email',
  phone: 'Phone',
  childAge: "Child's age",
  childGrade: 'Grade applying for',
  interest: 'Interest',
  preferredDate: 'Preferred date',
  preferredTime: 'Preferred time',
  message: 'Message',
  notes: 'Notes',
  sourcePage: 'Submitted from',
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Attach at most this much; anything bigger is listed with an admin link instead. */
const MAX_ATTACH_BYTES = 15 * 1024 * 1024

type Attachment = { filename: string; content: Buffer; contentType: string }

/**
 * The applicant's CV, read straight from storage (never a public URL: the file is staff-only).
 * The CV doc is created BEFORE the application (submitCareerApplication), so it exists by now.
 * Attaching it is a deliberate decision by the school (it used to stay behind the admin login).
 */
async function loadCv(
  req: Parameters<CollectionAfterChangeHook>[0]['req'],
  cvRef: unknown,
): Promise<{ attachments: Attachment[]; skipped: string[] }> {
  const attachments: Attachment[] = []
  const skipped: string[] = []
  const id = (typeof cvRef === 'object' && cvRef ? (cvRef as { id: string | number }).id : cvRef) as string | number | null
  if (id == null) return { attachments, skipped }
  const cv = (await req.payload.findByID({ collection: 'career-cvs', id, depth: 0, overrideAccess: true })) as unknown as {
    filename?: string
    filesize?: number
    mimeType?: string
    prefix?: string
  }
  if (!cv?.filename) return { attachments, skipped }
  if ((cv.filesize ?? 0) > MAX_ATTACH_BYTES) {
    skipped.push(cv.filename)
    return { attachments, skipped }
  }
  const s3 = new S3Client({
    endpoint: process.env.S3_ENDPOINT,
    region: process.env.S3_REGION || 'us-east-1',
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID as string,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY as string,
    },
  })
  const obj = await s3.send(
    new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: `${cv.prefix ? `${cv.prefix}/` : ''}${cv.filename}` }),
  )
  const content = Buffer.from(await (obj.Body as { transformToByteArray(): Promise<Uint8Array> }).transformToByteArray())
  attachments.push({ filename: cv.filename, content, contentType: cv.mimeType || 'application/octet-stream' })
  return { attachments, skipped }
}

export const notifyLead = (kind: string, formKey: FormKey): CollectionAfterChangeHook =>
  async ({ doc, operation, req }) => {
    if (operation !== 'create') return doc

    const isCareer = formKey === 'career-application'
    const base = (process.env.NEXT_PUBLIC_SERVER_URL || '').replace(/\/$/, '')
    const adminUrl = `${base}/admin`

    const rows = FIELD_ORDER.filter(
      (k) => doc?.[k] != null && String(doc[k]).trim() !== '',
    ).map((k) => ({ label: isCareer && k === 'message' ? 'Cover note' : (LABELS[k] ?? k), value: String(doc[k]) }))

    let attachments: Attachment[] | undefined
    if (isCareer) {
      try {
        const cv = await loadCv(req, doc?.cv)
        if (cv.attachments.length) attachments = cv.attachments
        for (const f of cv.skipped) rows.push({ label: 'CV (too large to attach)', value: `${f}: open the application in admin` })
        for (const a of cv.attachments) rows.push({ label: 'CV', value: `${a.filename} (attached)` })
      } catch (err) {
        req.payload.logger.error(`[notifyLead] could not attach the CV: ${(err as Error)?.message ?? err}`)
        rows.push({ label: 'CV', value: 'Could not be attached, open the application in admin' })
      }
    }

    const record = isCareer ? `${adminUrl}/collections/career-applications/${doc.id}` : adminUrl
    const lead = isCareer ? 'Please review and reply to the applicant.' : ''

    const text =
      (lead ? `${lead}\n\n` : '') +
      `New ${kind} from the website:\n\n` +
      rows.map((r) => `${r.label}: ${r.value}`).join('\n') +
      `\n\nManage it here: ${record}`

    const html =
      (lead ? `<p style="font-family:Arial,sans-serif;font-size:14px;margin:0 0 12px"><strong>${escapeHtml(lead)}</strong></p>` : '') +
      `<h2 style="font-family:Arial,sans-serif;color:#11024d;margin:0 0 12px">New ${escapeHtml(kind)}</h2>` +
      `<table style="font-family:Arial,sans-serif;font-size:14px;border-collapse:collapse">` +
      rows
        .map(
          (r) =>
            `<tr><td style="padding:4px 16px 4px 0;color:#666;vertical-align:top;white-space:nowrap"><strong>${escapeHtml(
              r.label,
            )}</strong></td><td style="padding:4px 0;color:#111">${escapeHtml(r.value).replace(/\n/g, '<br>')}</td></tr>`,
        )
        .join('') +
      `</table>` +
      `<p style="font-family:Arial,sans-serif;font-size:14px;margin-top:16px"><a href="${record}" style="color:#E0A93B">Open in admin →</a></p>`

    const who = doc?.parentName ?? doc?.fullName ?? doc?.authorName ?? doc?.studentName ?? 'Unknown'
    const subject = isCareer
      ? `New job application: ${who}, ${doc?.positionLabel ?? doc?.position ?? 'position not given'}`
      : `New ${kind}: ${who}${doc?.preferredCampus ? `, ${doc.preferredCampus}` : ''}`
    // Staff can hit "Reply" and write straight back to the parent or applicant.
    const replyTo = typeof doc?.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(doc.email) ? doc.email : undefined

    try {
      const rec = await getFormRecipients(req.payload, formKey, doc?.preferredCampus)
      const send = async (label: string, opts: Parameters<typeof req.payload.sendEmail>[0]) => {
        try {
          await req.payload.sendEmail(opts)
        } catch (err) {
          req.payload.logger.error(`[notifyLead] ${label} for "${kind}" failed: ${(err as Error)?.message ?? err}`)
        }
      }
      await send('notification', { to: rec.to.join(', '), replyTo, subject, text, html, attachments })
      // Separate message: the submitter is never copied, so they never see the managers' addresses.
      if (rec.managers.length) {
        await send('managers copy', { to: rec.managers.join(', '), replyTo, subject: `[Copy] ${subject}`, text, html, attachments })
      }
    } catch (err) {
      req.payload.logger.error(
        `[notifyLead] failed to send "${kind}" notification: ${(err as Error)?.message ?? err}`,
      )
    }

    return doc
  }
