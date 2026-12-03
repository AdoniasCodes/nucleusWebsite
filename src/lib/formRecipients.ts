import type { Payload } from 'payload'

/** Every form that emails the school. The key is stored in the "Form notifications" global. */
export const FORM_OPTIONS = [
  { label: 'Registration: Primary and Lower Secondary Campus (Year 1 to Year 9)', value: 'registration' },
  { label: 'Registration: Early Years Campus', value: 'registration-early-years' },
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
const fallbackTo = (form: FormKey): string[] =>
  form === 'registration-early-years'
    ? split(process.env.EARLY_YEARS_NOTIFY_TO || EARLY_YEARS_DEFAULT)
    : ADMISSIONS_KEYS.includes(form)
    ? split(process.env.ADMISSIONS_NOTIFY_TO || 'melatnucleus@gmail.com')
    : split(process.env.LEAD_NOTIFY_TO || 'info@nucleusinternationalschoolsystem.com')

const fallbackManagers = (): string[] =>
  split(process.env.ADMISSIONS_MANAGERS_NOTIFY_TO || 'nigussienathan@gmail.com, yonasendale57@gmail.com')

/**
 * Who gets the emails for one form. Reads the "Form notifications" global on every call (no cache),
 * so an admin change applies to the very next submission. Never throws.
 *  - to: that form's list; if empty, the env/code fallback.
 *  - managers: the separate copy sent for every form (empty list = no copy; env fallback only
 *    when the global itself cannot be read).
 */
export async function getFormRecipients(
  payload: Payload,
  form: FormKey,
): Promise<{ to: string[]; managers: string[] }> {
  try {
    const g = (await payload.findGlobal({ slug: 'form-notifications', depth: 0 })) as unknown as {
      routes?: { form?: string; recipients?: unknown }[]
      managersCopy?: unknown
    }
    const mine = (g.routes ?? []).filter((r) => r.form === form).flatMap((r) => clean(r.recipients))
    const to = [...new Set(mine)]
    return { to: to.length ? to : fallbackTo(form), managers: clean(g.managersCopy) }
  } catch (err) {
    payload.logger.error(`[formRecipients] could not read the global, using fallbacks: ${(err as Error)?.message ?? err}`)
    return { to: fallbackTo(form), managers: fallbackManagers() }
  }
}
