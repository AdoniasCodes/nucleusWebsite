'use client'

import { useDocumentInfo } from '@payloadcms/ui'

/** Edit-view button: downloads the application on the school's own designed form (staff-only route). */
export function DownloadFilledForm() {
  const { id } = useDocumentInfo()
  if (!id) return null
  return (
    <div style={{ margin: '0 0 24px' }}>
      <a
        href={`/api/admission-applications/${id}/pdf`}
        download
        className="btn btn--style-primary btn--size-medium"
        style={{ display: 'inline-block', textDecoration: 'none' }}
      >
        Download filled form (PDF)
      </a>
    </div>
  )
}
