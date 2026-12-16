/**
 * "Term Highlights": three newsletter issues and their companion blogs for the end of the
 * first term, December 2026. Source: the School Director's letter to parents of 14 Dec 2026.
 *
 * NOT PUBLISHED while `heroImageUrl` is '': both seed scripts skip those entries. After the
 * events (17 and 18 Dec): add photos, confirm each thing happened as written, then seed.
 */
import type { ContentBlock } from '../lib/lexical'
import { POST_FAQS } from '../lib/postFaqs'

type Section = {
  heading?: string
  style?: 'auto' | 'highlight' | 'gallery'
  body: ContentBlock[]
  images?: { imageUrl: string; alt: string; caption?: string; portrait?: boolean }[]
  videoUrl?: string
  videoPoster?: string
  videoCaption?: string
}

type Meta = { title: string; description: string }

type Issue = {
  seriesSlug: string
  article: {
    title: string
    slug: string
    excerpt: string
    heroImageUrl: string
    publishedAt: string
    playlistPart: number
    meta: Meta
  }
  sections: Section[]
}

type Blog = {
  title: string
  slug: string
  category: 'news' | 'academics' | 'admissions' | 'campus-life' | 'parent-resources'
  excerpt: string
  heroImageUrl: string
  publishedAt: string
  meta: Meta
  sections: Section[]
  related: { label: string; url: string }[]
}

const HERO = {
  festive: '',
  art: '',
  reports: '',
}

const faqBody = (slug: string): ContentBlock[] =>
  (POST_FAQS[slug] ?? []).map((f) => ({ p: `${f.q} ${f.a}` }))

export const TERM_SERIES = {
  title: 'Term Highlights',
  slug: 'term-highlights',
  description:
    'The moments that close each term at Nucleus International Schools in Addis Ababa: celebrations, student exhibitions and reports, told for parents.',
  coverImageUrl: HERO.art,
  related: [
    { label: 'Inclusive school celebrations: a parent guide', url: '/news/inclusive-school-celebrations' },
    { label: 'Why art and design matter in primary school', url: '/news/art-and-design-in-primary-school' },
    { label: 'How to read a school report card', url: '/news/how-to-read-a-school-report-card' },
    { label: 'The Cambridge pathway at Nucleus', url: '/cambridge-pathway' },
    { label: 'Register your child at Nucleus', url: '/register' },
  ],
}

export const TERM_ISSUES: Issue[] = [
  {
    seriesSlug: 'term-highlights',
    article: {
      title: 'Festive School Activities at Nucleus: A Morning for Every Child',
      slug: 'festive-activities-at-nucleus',
      excerpt:
        'Red clothes, seasonal costumes and a morning of activities with no religious focus. Here is how Nucleus International Schools planned an end-of-term celebration that every family could choose to join.',
      heroImageUrl: HERO.festive,
      publishedAt: '2026-12-21T06:00:00.000Z',
      playlistPart: 1,
      meta: {
        title: 'Festive School Activities for Every Child',
        description:
          'How Nucleus in Addis Ababa held festive school activities in a secular, inclusive spirit, with a free choice for every family on taking part.',
      },
    },
    sections: [
      {
        body: [
          { p: 'On Thursday 17 December, children across Nucleus International Schools spent the morning on festive activities. They ran from 10 am to 12 noon, as our first term came to a close.' },
          { p: 'The activities were secular and non-religious. The aim was simple: a happy morning that was open to every child.' },
        ],
      },
      {
        heading: 'What could children wear?',
        body: [
          { p: 'Children were welcome to come in red, in festive colours or in a seasonal costume. Nobody had to.' },
        ],
      },
      {
        heading: 'A free choice for every family',
        body: [
          { p: 'Our families come from many cultures and religions. We respect that.' },
          { p: 'Parents who preferred their child not to take part could tell the class teacher through the Communication Book. We would then arrange other activities for that child.' },
        ],
      },
    ],
  },
  {
    seriesSlug: 'term-highlights',
    article: {
      title: 'School Art and Design Fair: Young Artists at Nucleus',
      slug: 'art-and-design-fair-at-nucleus',
      excerpt:
        'Speeches and a ribbon cutting opened the day. The Art and Design Fair at Nucleus International Schools let young artists show and sell what they made in Term 1, with half of each sale going to school charity.',
      heroImageUrl: HERO.art,
      publishedAt: '2026-12-21T07:00:00.000Z',
      playlistPart: 2,
      meta: {
        title: 'School Art and Design Fair at Nucleus, Addis Ababa',
        description:
          'Children sold their own work at our school art and design fair in Addis Ababa. Half of each sale goes to school charity, half to the young artist.',
      },
    },
    sections: [
      {
        body: [
          { p: 'On Friday 18 December we invited parents to our Art and Design Fair. It ran from 1 pm to 3 pm.' },
          { p: 'The opening began at 1 pm. Our School Director, Richard Wainwright, spoke briefly, along with Ms Annette, our Art Teacher, and Ato Amanuel, our Design Teacher. Then came the ribbon cutting.' },
        ],
      },
      {
        heading: 'Art that children could sell',
        body: [
          { p: 'The children put their artwork on show, and it was there to buy. Half of the money goes to our school charity. The other half goes to the young artists themselves.' },
        ],
      },
      {
        heading: 'The Design Workshop',
        body: [
          { p: 'Parents were also invited into our Design Workshop. There they could see how the children’s practical and design skills grew during Term 1.' },
        ],
      },
      {
        heading: 'Questions to ask your young artist',
        style: 'highlight',
        body: [
          { ul: ['What gave you the idea?', 'How did your idea change as you worked?', 'What did you learn while making it?'] },
        ],
      },
    ],
  },
  {
    seriesSlug: 'term-highlights',
    article: {
      title: 'End of First Term Report Cards: How Nucleus Closed Term 1',
      slug: 'end-of-first-term-report-cards-at-nucleus',
      excerpt:
        'The first term at Nucleus International Schools ended with an art fair and report cards. Here is how reports reached parents, what they are for, and our School Director’s thanks to families before the holiday.',
      heroImageUrl: HERO.reports,
      publishedAt: '2026-12-21T08:00:00.000Z',
      playlistPart: 3,
      meta: {
        title: 'End of First Term Report Cards at Nucleus, Addis Ababa',
        description:
          'How end of first term report cards reached Nucleus parents in Addis Ababa, what each report is for, and a thank you from our School Director.',
      },
    },
    sections: [
      {
        body: [
          { p: 'Friday 18 December was a full day. After visiting the Art and Design Fair, parents could take their children home.' },
          { p: 'On the way out, they collected each child’s end-of-term report card from Ms Melat and Ms Sharon, at a collection point near the school gate.' },
        ],
      },
      {
        heading: 'What the report is for',
        body: [
          { p: 'A report card is a chance to look at your child’s progress. It shows what to celebrate. It also shows what to work on in Term 2.' },
        ],
      },
      {
        heading: 'Thank you from our School Director',
        style: 'highlight',
        body: [
          { p: 'Richard Wainwright thanked parents for their support and for the trust they place in Nucleus. He wished every family a happy and restful holiday. He also looked forward to a new term, with more chances for children to grow.' },
        ],
      },
    ],
  },
]

export const TERM_POSTS: Blog[] = [
  {
    title: 'Inclusive School Celebrations: What Parents Should Expect',
    slug: 'inclusive-school-celebrations',
    category: 'parent-resources',
    excerpt:
      'How can a school celebrate without leaving any child out? Here is what inclusive school celebrations look like, what to ask your school, and how to talk with your child when families celebrate in different ways.',
    heroImageUrl: HERO.festive,
    publishedAt: '2026-12-21T06:00:00.000Z',
    meta: {
      title: 'Inclusive School Celebrations: Parent Guide',
      description:
        'What inclusive school celebrations look like, how families can opt out, and what to ask an international school in Addis Ababa before term starts.',
    },
    sections: [
      {
        body: [
          { p: 'At an international school in Addis Ababa, one class can hold children from many cultures and faiths. So how does a school celebrate without leaving someone out?' },
          { p: 'Inclusive school celebrations are events that every child can join with comfort. No child is pushed to take part, and no child is left with nothing to do.' },
        ],
      },
      {
        heading: 'What makes a school celebration inclusive?',
        body: [
          { ul: [
            'The focus is on being together, not on one religion.',
            'Dressing up is welcome but never required.',
            'Parents hear about the event before it happens.',
            'Families can opt out in a simple, private way.',
            'A child who opts out gets a real activity, not a chair in the corner.',
          ] },
        ],
      },
      {
        heading: 'How Nucleus handled it this term',
        body: [
          { p: 'For our end-of-term festive morning, the activities were secular and non-religious. Children could wear red, festive colours or a costume if they wished. Families who preferred not to take part could tell the class teacher through the Communication Book, and other activities would be arranged.' },
        ],
      },
      {
        heading: 'How to talk to your child about it',
        body: [
          { p: 'Children notice differences early. A short, calm answer works best. You might say: “Families celebrate different things. Ours does it this way, and theirs does it that way.”' },
          { p: 'Then ask your child what their friends enjoy at home. Listening is how respect starts.' },
        ],
      },
      { heading: 'Questions parents ask', body: faqBody('inclusive-school-celebrations') },
    ],
    related: [
      { label: 'Our festive morning at Nucleus', url: '/newsletter/festive-activities-at-nucleus' },
      { label: 'The Cambridge pathway at Nucleus', url: '/cambridge-pathway' },
      { label: 'Register your child at Nucleus', url: '/register' },
    ],
  },
  {
    title: 'Art and Design in Primary School: Why It Matters',
    slug: 'art-and-design-in-primary-school',
    category: 'academics',
    excerpt:
      'Art and design in primary school teaches children to look closely, try ideas, fix mistakes and explain their choices. Here is what your child gains, and simple ways to support it at home.',
    heroImageUrl: HERO.art,
    publishedAt: '2026-12-21T07:00:00.000Z',
    meta: {
      title: 'Art and Design in Primary School: Why It Matters',
      description:
        'What children learn from art and design in primary school, from close looking to problem solving, and easy ways for parents to help at home.',
    },
    sections: [
      {
        body: [
          { p: 'Art can look like the easy part of the school day. It asks a lot of a child. They have to decide what to make. Then they must carry on when it goes wrong.' },
          { p: 'Art & Design is a subject in Cambridge Primary, part of the international Cambridge curriculum. It sits beside subjects such as English and maths.' },
        ],
      },
      {
        heading: 'What do children learn from art and design?',
        body: [
          { ul: [
            'To look closely before they draw or build.',
            'To try an idea, judge it and change it.',
            'To use their hands with care and control.',
            'To explain why they made a choice.',
            'To finish something and share it with others.',
          ] },
        ],
      },
      {
        heading: 'Why design is different from art',
        body: [
          { p: 'Art often starts with something a child wants to say. Design often starts with a problem to solve: who will use this, and will it work? Children need both.' },
        ],
      },
      {
        heading: 'How to support it at home',
        body: [
          { p: 'Praise the thinking, not only the picture. “I like how you tried two colours first” tells a child that effort and choices count. “That’s beautiful” does not tell them much.' },
          { p: 'Keep paper, glue and safe scissors where your child can reach them. Then let the result be theirs, even if the house has a roof that leans.' },
        ],
      },
      { heading: 'Questions parents ask', body: faqBody('art-and-design-in-primary-school') },
    ],
    related: [
      { label: 'Inside the Nucleus Art and Design Fair', url: '/newsletter/art-and-design-fair-at-nucleus' },
      { label: 'The Cambridge pathway at Nucleus', url: '/cambridge-pathway' },
      { label: 'Register your child at Nucleus', url: '/register' },
    ],
  },
  {
    title: 'How to Read Your Child’s School Report Card',
    slug: 'how-to-read-a-school-report-card',
    category: 'parent-resources',
    excerpt:
      'A school report card is more than grades and marks. Here is how to read it calmly, what to look for first, what to say to your child, and what to ask the teacher before next term.',
    heroImageUrl: HERO.reports,
    publishedAt: '2026-12-21T08:00:00.000Z',
    meta: {
      title: 'How to Read a School Report Card',
      description:
        'A calm, simple way to read a school report card: what to check first, what to say to your child, and which questions to bring to the teacher.',
    },
    sections: [
      {
        body: [
          { p: 'The report arrives, and the eyes go straight to the lowest mark. Wait a moment. A school report card says far more than one mark can.' },
          { p: 'Read it once on your own, without your child watching your face. Then read it again slowly.' },
        ],
      },
      {
        heading: 'What should you look for first?',
        body: [
          { ul: [
            'Strengths. Find at least two before anything else.',
            'Teacher comments. They often explain what a mark cannot.',
            'Effort and habits, such as listening well or asking for help.',
            'One or two areas to work on next term. Not six.',
          ] },
        ],
      },
      {
        heading: 'What to say to your child',
        body: [
          { p: 'Start with something specific and true: “Your teacher says you ask good questions.” Then ask, “Which part of this term did you enjoy? What felt hard?”' },
          { p: 'Avoid comparing your child with a brother, sister or classmate. Comparison tells a child that the report is a ranking. It should be a map.' },
        ],
      },
      {
        heading: 'What to ask the teacher',
        body: [
          { ul: [
            'What is my child doing well?',
            'What is the one thing that would help most next term?',
            'What can we do at home for ten minutes a day?',
          ] },
        ],
      },
      { heading: 'Questions parents ask', body: faqBody('how-to-read-a-school-report-card') },
    ],
    related: [
      { label: 'How Nucleus closed the first term', url: '/newsletter/end-of-first-term-report-cards-at-nucleus' },
      { label: 'How to help a child who is struggling at school', url: '/news/how-to-help-a-child-struggling-at-school' },
      { label: 'Register your child at Nucleus', url: '/register' },
    ],
  },
]
