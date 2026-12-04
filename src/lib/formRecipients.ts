import type { Payload } from 'payload'

import { campusKey, type CampusKey } from './campuses'

/** Every form that emails the school. The key is stored in the "Form notifications" global. */
export const FORM_OPTIONS = [
  { label: 'Registration', value: 'registration' },
  { label: 'Admissions enquiry', value: 'admissions-enquiry' },
  { label: 'Tour or visit booking', value: 'tour-booking' },
  { label: 'Career application', value: 'career-application' },
  { label: 'Summer camp registration', value: 'summer-camp' },
  { label: 'Parent testimonial', value: 'testimonial' },
] as const

export type FormKey = (typeof FORM_OPTIONS)[number]['value']

const ADMISSIONS_KEYS: FormKey[] = ['registration', 'admissions-enquiry']
const EARLY_YEARS_DEFAULT = 'sabafiresew@gmail.com'

const split = (s: string | undefined) =>
  (s ?? '')
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean)

const clean = (list: unknown): string[] => {
  const out = (Array.isArray(list) ? list : [])
    .map((r) => (typeof r?.email === 'string' ? r.email.trim() : ''))
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
  return [...new Set(out)]
}

/** Code defaults and env overrides: used only when a list is empty or the global cannot be read. */
const fallbackTo = (form: FormKey, campus?: CampusKey): string[] =>
  ADMISSIONS_KEYS.includes(form) && campus === 'early-years'
    ? split(process.env.EARLY_YEARS_NOTIFY_TO || EARLY_YEARS_DEFAULT)
    : ADMISSIONS_KEYS.includes(form)
    ? split(process.env.ADMISSIONS_NOTIFY_TO || 'melatnucleus@gmail.com')
    : split(process.env.LEAD_NOTIFY_TO || 'info@nucleusinternationalschoolsystem.com')

const fallbackManagers = (): string[] =>
  split(process.env.ADMISSIONS_MANAGERS_NOTIFY_TO || 'nigussienathan@gmail.com, yonasendale57@gmail.com')

/**
 * Who gets the emails for one form. Reads the "Form notifications" global on every call (no cache),
 * so an admin change applies to the very next submission. Never throws.
 *  - to: the row for this form AND this campus; else the form's all-campus row (campus blank);
 *    else the env/code fallback. `campusText` is the campus as stored on the submission.
 *  - managers: the separate copy sent for every form (empty list = no copy; env fallback only
 *    when the global itself cannot be read).
 */
export async function getFormRecipients(
  payload: Payload,
  form: FormKey,
  campusText?: unknown,
): Promise<{ to: string[]; managers: string[] }> {
  const campus = campusKey(campusText)
  try {
    const g = (await payload.findGlobal({ slug: 'form-notifications', depth: 0 })) as unknown as {
      routes?: { form?: string; campus?: string | null; recipients?: unknown }[]
      managersCopy?: unknown
    }
    const pick = (c: string | undefined) =>
      [...new Set((g.routes ?? []).filter((r) => r.form === form && (r.campus || undefined) === c).flatMap((r) => clean(r.recipients)))]
    const own = campus ? pick(campus) : []
    const to = own.length ? own : pick(undefined)
    return { to: to.length ? to : fallbackTo(form, campus), managers: clean(g.managersCopy) }
  } catch (err) {
    payload.logger.error(`[formRecipients] could not read the global, using fallbacks: ${(err as Error)?.message ?? err}`)
    return { to: fallbackTo(form, campus), managers: fallbackManagers() }
  }
}
