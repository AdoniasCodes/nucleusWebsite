import type { SiteSetting, SeoSetting } from '@/payload-types'
import { SERVER_URL } from '@/lib/serverUrl'

const mediaUrl = (m: unknown): string | undefined =>
  m && typeof m === 'object' && 'url' in m && typeof (m as { url?: string }).url === 'string'
    ? new URL((m as { url: string }).url, SERVER_URL).toString()
    : undefined

/**
 * Site-wide JSON-LD: EducationalOrganization (with local-business signals: address,
 * geo, phones) + WebSite. Rendered once in the homepage <head>. See project-docs/schema.md.
 */
export function buildOrganizationSchema(settings?: SiteSetting | null, seo?: SeoSetting | null) {
  const name = seo?.siteName ?? settings?.schoolName ?? 'Nucleus International Schools'
  // Per-campus phones win when set; the legacy flat list is the fallback. JSON-LD wants no spaces.
  const campusPhones = (settings?.campusPhones ?? []).map((p) => p.number).filter(Boolean) as string[]
  const phones = (campusPhones.length ? campusPhones : ((settings?.phones ?? []).map((p) => p.number).filter(Boolean) as string[])).map(
    (n) => n.replace(/\s/g, ''),
  )
  const sameAs = (settings?.socials ?? []).map((s) => s.url).filter(Boolean) as string[]
  const logo = mediaUrl(seo?.organization?.logo) || `${SERVER_URL}/images/nucleus-logo.png`

  const organization = {
    '@context': 'https://schema.org',
    '@type': ['EducationalOrganization', 'LocalBusiness'],
    '@id': `${SERVER_URL}/#organization`,
    name,
    legalName: seo?.organization?.legalName ?? name,
    url: SERVER_URL,
    description: seo?.defaultMetaDescription ?? undefined,
    ...(logo ? { logo, image: logo } : {}),
    ...(phones.length ? { telephone: phones } : {}),
    ...(seo?.organization?.foundingYear ? { foundingDate: seo.organization.foundingYear } : {}),
    address: {
      '@type': 'PostalAddress',
      streetAddress:
        settings?.address ?? 'Sarbet Vatican, behind the Vatican Embassy (Cambridge Primary and Lower Secondary Campus); South African Campus, Bisrate Gebriel (Early Years Campus)',
      addressLocality: 'Addis Ababa',
      addressCountry: 'ET',
    },
    ...(settings?.latitude && settings?.longitude
      ? { geo: { '@type': 'GeoCoordinates', latitude: settings.latitude, longitude: settings.longitude } }
      : {}),
    ...(sameAs.length ? { sameAs } : {}),
    // The preschool runs its own site; this ties the two domains together for Google.
    subOrganization: { '@type': 'Preschool', name: 'Nucleus International Preschool', url: 'https://nucleusinternationalpreschool.com' },
    hasCredential: {
      '@type': 'EducationalOccupationalCredential',
      name: 'Cambridge Primary School registration',
      credentialCategory: 'Registration',
      identifier: 'ET030',
      recognizedBy: {
        '@type': 'Organization',
        name: 'Cambridge University Press & Assessment',
        url: 'https://www.cambridgeinternational.org',
      },
    },
  }

  const website = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SERVER_URL}/#website`,
    url: SERVER_URL,
    name,
    publisher: { '@id': `${SERVER_URL}/#organization` },
  }

  return [organization, website]
}

/**
 * Page title with the brand appended: the full name when the whole title fits Google's ~60
 * characters, otherwise the short "Nucleus" so the SERP does not cut the keyword off.
 */
export function brandTitle(title: string): string {
  const full = `${title} | Nucleus International Schools`
  return full.length <= 60 ? full : `${title} | Nucleus`
}

/**
 * Meta description from long editor copy: whole sentences up to ~160 characters, so the SERP
 * snippet ends on a full stop instead of being cut mid-word.
 */
export function metaDescription(text: string, max = 160): string {
  if (text.length <= max) return text
  const sentences = text.match(/[^.!?]+[.!?]+(\s|$)/g) ?? []
  let out = ''
  for (const s of sentences) {
    if ((out + s).trim().length > max) break
    out += s
  }
  return out.trim() || `${text.slice(0, text.lastIndexOf(' ', max - 1))}.`
}

/** Breadcrumb JSON-LD for inner pages (clarifies hierarchy for search + AEO). */
export function buildBreadcrumbSchema(trail: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((t, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: t.name,
      item: `${SERVER_URL}${t.path}`,
    })),
  }
}
