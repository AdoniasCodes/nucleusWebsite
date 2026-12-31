/**
 * One-off (31 Dec 2026): links three main-site articles to the preschool's main pages, not only its blog.
 * Skips a post that already links there. Run: PAYLOAD_SKIP_PUSH=true pnpm exec tsx scripts/link-preschool-2026-12-31.ts
 */
import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { richTextFromBlocks } from '../src/lib/lexical'

const PRE = 'https://nucleusinternationalpreschool.com'

const LINKS: [slug: string, url: string, text: string][] = [
  ['best-kindergarten-addis-ababa', `${PRE}/programs`, `Want to see what children do at each age? Look at our [international preschool programmes](${PRE}/programs) for ages 3 to 5.`],
  ['how-to-choose-international-school-addis-ababa', `${PRE}/new-campus`, `If your child is 3 to 5, you can also visit our [preschool campus in Bisrate Gebriel](${PRE}/new-campus).`],
  ['best-age-to-start-school', `${PRE}/admissions`, `Ready to start? Here is how [preschool admissions](${PRE}/admissions) work at our Early Years Campus.`],
]

const run = async () => {
  const payload = await getPayload({ config })
  for (const [slug, url, text] of LINKS) {
    const post = (await payload.find({ collection: 'posts', where: { slug: { equals: slug } }, limit: 1, depth: 0 })).docs[0]
    const sections = post?.sections
    if (!sections?.length) throw new Error(`no sections: ${slug}`)
    if (JSON.stringify(sections).includes(`"${url}"`)) continue
    // Section 2 already holds the December blog link, so this one goes in the section after it.
    const section = sections[Math.min(2, sections.length - 1)]
    if (!section.body) throw new Error(`no body: ${slug}`)
    section.body.root.children.push(...(richTextFromBlocks([{ p: text }]).root.children as typeof section.body.root.children))
    await payload.update({ collection: 'posts', id: post.id, data: { sections } })
    console.log('linked', slug, '->', url, '| after heading:', (section as { heading?: string }).heading)
  }
  process.exit(0)
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
