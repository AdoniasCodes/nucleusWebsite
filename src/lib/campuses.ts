/**
 * Every campus a form can be sent for. Plain module (no 'use client') so forms, collections and
 * email hooks share it. A new campus = one line here, plus its value added to the Postgres enum
 * `enum_form_notifications_routes_campus` (see instructions.md "Change who receives form emails").
 * `match` recognises the campus inside any stored campus text (forms store the visible label).
 */
export const CAMPUSES = [
  {
    value: 'early-years',
    label: 'Early Years Campus (Bisrate Gabriel)',
    match: /bisrate|early years|mekanisa|south african/i,
  },
  {
    value: 'primary',
    label: 'Primary and Middle School Campus (Vatican)',
    match: /vatican|primary and|lower secondary/i,
  },
] as const

export type CampusKey = (typeof CAMPUSES)[number]['value']

/** Admin select options (label + value only). */
export const CAMPUS_OPTIONS = CAMPUSES.map(({ label, value }) => ({ label, value }))

/** Which campus a stored campus text means, or undefined for blank / "no preference". */
export const campusKey = (text: unknown): CampusKey | undefined =>
  typeof text === 'string' && text.trim() ? CAMPUSES.find((c) => c.match.test(text))?.value : undefined
