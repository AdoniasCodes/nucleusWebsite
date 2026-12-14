/**
 * One-off (14 Dec 2026): one in-text link from main-site articles to the matching preschool page.
 * Skips a post that already links there. Run: PAYLOAD_SKIP_PUSH=true pnpm exec tsx scripts/link-preschool-2026-12-14.ts
 */
import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'
import { richTextFromBlocks } from '../src/lib/lexical'

const PRE = 'https://nucleusinternationalpreschool.com'

const LINKS: [slug: string, url: string, text: string][] = [
  ['best-kindergarten-addis-ababa', `${PRE}/blog/preschool-nursery-kindergarten-difference`, `Not sure what the names mean? Our Early Years team explains [the difference between nursery, preschool and kindergarten](${PRE}/blog/preschool-nursery-kindergarten-difference).`],
  ['stem-education-for-kids', `${PRE}/blog/stem-for-preschoolers`, `For three to five year olds, see these [simple STEM activities for preschoolers](${PRE}/blog/stem-for-preschoolers).`],
  ['inquiry-based-learning-primary-school', `${PRE}/blog/play-based-learning-in-preschool`, `Before Year 1, the same curiosity grows through play. Read how [play-based learning works in preschool](${PRE}/blog/play-based-learning-in-preschool).`],
  ['how-to-choose-international-school-addis-ababa', `${PRE}/blog/how-to-choose-a-preschool-in-addis-ababa`, `Looking for a younger child? Use our guide on [how to choose a preschool in Addis Ababa](${PRE}/blog/how-to-choose-a-preschool-in-addis-ababa).`],
  ['best-age-to-start-school', `${PRE}/blog/what-age-to-start-preschool`, `If your child is not yet five, start with [what age to start preschool](${PRE}/blog/what-age-to-start-preschool).`],
]

const run = async () => {
  const payload = await getPayload({ config })
  for (const [slug, url, text] of LINKS) {
    const post = (await payload.find({ collection: 'posts', where: { slug: { equals: slug } }, limit: 1, depth: 0 })).docs[0]
    const sections = post?.sections
    if (!sections?.length) throw new Error(`no sections: ${slug}`)
    if (JSON.stringify(sections).includes(`"${url}"`)) continue
    const i = Math.min(1, sections.length - 1)
    const body = sections[i].body!
    body.root.children.push(...(richTextFromBlocks([{ p: text }]).root.children as typeof body.root.children))
    await payload.update({ collection: 'posts', id: post.id, data: { sections } })
    console.log('linked', slug, '->', url)
  }
  process.exit(0)
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
