/**
 * Campus-locked variants of the admission form. Plain module (NO 'use client') so BOTH the client
 * form (ApplicationForm) and server code (AdmissionApplicationBlock) can import real values:
 * importing data from a 'use client' module into a server component yields an opaque client
 * reference, and the block would hand the form an object whose fields are all undefined.
 *
 * Parents were picking the wrong campus on a single combined form, so each campus now has its own
 * page: the grade list is cut down to what that campus actually teaches, and the campus itself is
 * fixed rather than a choice.
 */

export type ApplicationVariant = {
  /** Storage-key suffix, so a half-filled draft never leaks between the two forms. */
  key: string
  /** Grades this campus accepts. Replaces the full Early Years to Year 9 list. */
  grades: string[]
  /** The one campus this form registers for. Shown read-only and posted as `preferredCampus`. */
  campus: string
  /** Human sentence under the campus, e.g. where it is. */
  campusNote: string
}

export const APPLICATION_VARIANTS = {
  primary: {
    key: 'primary',
    grades: ['Early Year 1', 'Early Year 2'],
    // Keep "Bisrate" in the stored campus text: submitApplication's call-us line keys off it.
    campus: 'Early Years Campus (South African Campus, Bisrate Gebriel)',
    campusNote: 'Our Early Years Campus, South African Campus, Bisrate Gebriel (next to Adot Building), Addis Ababa.',
  },
  'grade-school': {
    key: 'grade-school',
    grades: ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Year 6', 'Year 7', 'Year 8', 'Year 9'],
    // Keep "Vatican" in the stored campus text: submitApplication's call-us line keys off it.
    campus: 'Cambridge Primary and Lower Secondary Campus (Vatican)',
    campusNote: 'Our Cambridge Primary and Lower Secondary Campus (Primary and Middle School) at Sarbet Vatican, 50 metres behind the Vatican Embassy, Addis Ababa.',
  },
} as const satisfies Record<string, ApplicationVariant>

/**
 * Visible label for a stored year-group value. New values are plain ("Early Year 1", "Year 5").
 * Old submissions are mapped on screen only: "Preschool" and "KG" read "Early Years", and
 * "Grade N" reads as Cambridge Year N + 1. Nothing stored is rewritten.
 */
export function gradeLabel(value: string): string {
  const old = /^Grade (\d+)$/.exec(value)
  if (old) return gradeLabel(`Year ${Number(old[1]) + 1}`)
  if (value === 'Preschool' || value === 'KG') return 'Early Years'
  if (value === 'Early Year 1') return 'Early Year 1 (ages 3\u20134)'
  if (value === 'Early Year 2') return 'Early Year 2 (ages 4\u20135)'
  const y = /^Year (\d+)$/.exec(value)
  return y ? `Year ${y[1]} (ages ${Number(y[1]) + 4}\u2013${Number(y[1]) + 5})` : value
}

export type ApplicationVariantKey = keyof typeof APPLICATION_VARIANTS
