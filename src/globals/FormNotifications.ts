import type { GlobalConfig } from 'payload'

import { isSuperAdmin, superAdminOnlyUI } from '../access'
import { CAMPUS_OPTIONS } from '../lib/campuses'
import { FORM_OPTIONS } from '../lib/formRecipients'

/**
 * Who receives the email for each website form. Super-admin only, never public.
 * Read by `getFormRecipients` on every submission (no cache), so a change here applies to the next one.
 * Deliberately NOT wrapped in withRevalidateGlobal: it affects no page.
 */
export const FormNotifications: GlobalConfig = {
  slug: 'form-notifications',
  label: 'Form notifications',
  admin: {
    group: 'Forms',
    hidden: ({ user }) => !superAdminOnlyUI({ req: { user } }),
    description: 'Choose who receives the email when someone sends a form on the website.',
  },
  access: { read: isSuperAdmin, update: isSuperAdmin },
  fields: [
    {
      name: 'routes',
      type: 'array',
      label: 'Who gets each form',
      labels: { singular: 'Form', plural: 'Forms' },
      admin: {
        description:
          'Add one row per form and campus, then list the people who should receive it. Each person gets the same email at once. A row with a campus gets only that campus\'s forms. A row with no campus gets the rest (forms with no campus chosen, or a campus with no row of its own). If nothing matches, the email goes to the school\'s default inbox.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'form', type: 'select', required: true, options: [...FORM_OPTIONS], admin: { width: '50%' } },
            {
              name: 'campus',
              type: 'select',
              options: CAMPUS_OPTIONS,
              admin: { width: '50%', description: 'Leave empty for all campuses.' },
            },
          ],
        },
        {
          name: 'recipients',
          type: 'array',
          labels: { singular: 'Person', plural: 'People' },
          minRows: 0,
          fields: [
            { name: 'email', type: 'email', required: true },
            { name: 'name', type: 'text', admin: { description: 'For your own reference, for example Melat.' } },
            { name: 'department', type: 'text', admin: { description: 'For example Admissions, HR or Management.' } },
          ],
        },
      ],
    },
    {
      name: 'managersCopy',
      type: 'array',
      label: 'Managers copy (every form)',
      labels: { singular: 'Manager', plural: 'Managers' },
      admin: {
        description:
          'These people get a separate copy of EVERY form email, marked "[Copy]" in the subject. The family or applicant is never copied on it, so they cannot see these addresses.',
      },
      fields: [
        { name: 'email', type: 'email', required: true },
        { name: 'name', type: 'text' },
      ],
    },
  ],
}
