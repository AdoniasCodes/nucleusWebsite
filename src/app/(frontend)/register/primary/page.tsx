import type { Metadata } from 'next'
import { BlockRenderer } from '@/components/blocks/BlockRenderer'
import { registerPages } from '@/components/blocks/registerPages'
import { JsonLd } from '@/components/seo/JsonLd'
import { buildBreadcrumbSchema } from '@/lib/seo'
import { shareImages } from '@/lib/shareImage'

/**
 * Early Years registration, locked to the Early Years Campus (South African Campus, Bisrate Gebriel). Its own route (rather
 * than a `defaultPages` entry) because the slug has a path segment and `[slug]` matches only one.
 */
const page = registerPages.primary

// Daily refresh (and on-demand from the admin) so the form token baked into the HTML never ages out.
export const revalidate = 86400

export const metadata: Metadata = {
  title: { absolute: page.seoTitle },
  description: page.description,
  alternates: { canonical: '/register/primary' },
  openGraph: {
    title: page.seoTitle,
    description: page.description,
    url: '/register/primary',
    images: shareImages(),
  },
  twitter: { card: 'summary_large_image', images: shareImages() },
}

export default function PrimaryRegistrationPage() {
  return (
    <>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Registration', path: '/register' },
          { name: page.title, path: '/register/primary' },
        ])}
      />
      <BlockRenderer blocks={page.layout} />
    </>
  )
}
