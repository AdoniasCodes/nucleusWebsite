import type { MetadataRoute } from 'next'
import { getPayloadClient } from '@/lib/payload'
import { defaultPages } from '@/components/blocks/defaultPages'
import { SERVER_URL } from '@/lib/serverUrl'

/**
 * Posts are seeded straight into the production database, so a sitemap generated only at
 * build time leaves every new article invisible to crawlers until the next deploy. Rebuild it
 * daily, and on demand whenever content is saved in the admin (hooks/revalidateSite.ts).
 */
export const revalidate = 86400

/** Blog posts aimed at the school's primary commercial queries. */
const HEAD_TERM_POSTS = new Set([
  'best-international-schools-addis-ababa',
  'best-cambridge-schools-addis-ababa',
  'international-school-fees-addis-ababa-2026',
  'ics-addis-ababa-fees-and-alternatives',
  'how-to-choose-international-school-addis-ababa',
  'robotics-coding-for-kids-addis-ababa',
  'summer-camp-activities-for-kids-addis-ababa',
  'teaching-critical-thinking-problem-solving-ethiopia',
  'taekwondo-classes-for-kids-addis-ababa',
  'cambridge-global-perspectives-explained',
  'inquiry-based-learning-primary-school',
  'maths-anxiety-in-children',
  'how-to-help-a-child-struggling-at-school',
  'emotional-intelligence-for-kids',
  'how-to-help-your-child-with-homework',
  // Curriculum cluster, Oct 2026.
  'cambridge-curriculum-ethiopia',
  'cambridge-early-years-curriculum',
  'what-children-learn-in-year-1',
  'cambridge-primary-curriculum-subjects',
  'cambridge-lower-secondary-curriculum',
  'stem-education-for-kids',
  'cambridge-computing-curriculum',
  'hands-on-learning',
  'best-kindergarten-addis-ababa',
  'british-vs-american-curriculum-addis-ababa',
])

/** Legal pages: indexed as trust signals, but never competing with the pages that sell. */
const LOW_PRIORITY_PAGES = new Set(['terms', 'privacy'])

/** Auto-generated sitemap of canonical URLs: home + all code/CMS pages + published posts. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base: MetadataRoute.Sitemap = [
    { url: SERVER_URL, changeFrequency: 'weekly', priority: 1 },
    // Every code-defined page (about, academics, program pages, register, contact, news…).
    ...Object.keys(defaultPages).map((slug) => ({
      url: `${SERVER_URL}/${slug}`,
      changeFrequency: LOW_PRIORITY_PAGES.has(slug) ? ('yearly' as const) : ('monthly' as const),
      // The registration form is the money page now that /admissions is retired.
      priority: slug === 'register' ? 0.9 : LOW_PRIORITY_PAGES.has(slug) ? 0.3 : 0.7,
    })),
    // The two campus-locked registration forms (own routes, so not in `defaultPages`).
    { url: `${SERVER_URL}/register/primary`, changeFrequency: 'monthly' as const, priority: 0.9 },
    { url: `${SERVER_URL}/register/grade-school`, changeFrequency: 'monthly' as const, priority: 0.9 },
    { url: `${SERVER_URL}/experience`, changeFrequency: 'weekly' as const, priority: 0.6 },
    // The newsletter index refreshes weekly, worth a high crawl priority.
    { url: `${SERVER_URL}/newsletter`, changeFrequency: 'weekly' as const, priority: 0.8 },
  ]

  try {
    const payload = await getPayloadClient()
    const [pages, posts, playlists] = await Promise.all([
      payload.find({ collection: 'pages', limit: 500, depth: 0, where: { _status: { equals: 'published' } } }),
      payload.find({ collection: 'posts', limit: 500, depth: 0, where: { _status: { equals: 'published' } } }),
      payload.find({ collection: 'playlists', limit: 100, depth: 0 }),
    ])

    for (const p of pages.docs) {
      if (!p.slug || p.slug === 'home') continue
      base.push({ url: `${SERVER_URL}/${p.slug}`, lastModified: p.updatedAt, changeFrequency: 'monthly', priority: 0.7 })
    }
    for (const post of posts.docs) {
      if (!post.slug) continue
      if (post.category === 'newsletter') {
        base.push({ url: `${SERVER_URL}/newsletter/${post.slug}`, lastModified: post.updatedAt, changeFrequency: 'weekly', priority: 0.6 })
      } else {
        // Head-term guides carry the queries the school actually competes for, so they get
        // a higher crawl priority than the rest of the blog.
        const priority = HEAD_TERM_POSTS.has(post.slug) ? 0.8 : 0.5
        base.push({ url: `${SERVER_URL}/news/${post.slug}`, lastModified: post.updatedAt, changeFrequency: 'monthly', priority })
      }
    }
    for (const pl of playlists.docs) {
      if (!pl.slug) continue
      base.push({ url: `${SERVER_URL}/newsletter/series/${pl.slug}`, lastModified: pl.updatedAt, changeFrequency: 'weekly', priority: 0.6 })
    }
  } catch {
    // DB unavailable at build/runtime → still return the static routes.
  }

  return base
}
