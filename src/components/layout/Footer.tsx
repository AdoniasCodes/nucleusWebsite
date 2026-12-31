import Link from 'next/link'
import Image from 'next/image'
import { getSiteSettings } from '@/lib/payload'
import { NAV } from './nav'
import { SocialLinks } from './SocialLinks'

const PROGRAMS = [
  { label: 'Cambridge Pathway', href: '/cambridge-pathway' },
  { label: 'Robotics & STEM', href: '/robotics-stem' },
  { label: 'Agriculture & Animal Care', href: '/agriculture-animal-care' },
  { label: 'Summer Camp', href: '/summer-camp' },
  { label: 'Nucleus International Preschool', href: 'https://nucleusinternationalpreschool.com' },
  { label: 'Preschool programmes', href: 'https://nucleusinternationalpreschool.com/programs' },
  { label: 'Preschool campus, Bisrate Gebriel', href: 'https://nucleusinternationalpreschool.com/new-campus' },
  { label: 'Admissions', href: '/register' },
  { label: 'Careers', href: '/careers' },
  { label: 'Share your experience', href: '/experience' },
]

/** Legal pages sit on the copyright line, the convention parents already scan for. */
const LEGAL = [
  { label: 'Terms & Conditions', href: '/terms' },
  { label: 'Privacy Policy', href: '/privacy' },
]

const CAMPUS_ORDER = [
  { value: 'preschool', label: 'Early Years Campus (Bisrate Gebriel)' },
  { value: 'grade-school', label: 'Cambridge Primary and Lower Secondary Campus (Vatican)' },
] as const

export async function Footer() {
  const settings = await getSiteSettings().catch(() => null)
  const schoolName = settings?.schoolName ?? 'Nucleus International Schools'
  // Per-campus phones when set in site-settings; otherwise the legacy flat list (fallback).
  const campusPhones = (settings?.campusPhones ?? []).filter((p) => p.number)
  const phones = settings?.phones ?? []
  const phoneGroups: { label?: string; numbers: string[] }[] = campusPhones.length
    ? CAMPUS_ORDER.map((c) => ({
        label: c.label,
        numbers: campusPhones.filter((p) => p.campus === c.value).map((p) => p.number),
      })).filter((g) => g.numbers.length)
    : [{ numbers: phones.map((p) => p.number ?? '').filter(Boolean) }]
  const address =
    settings?.address ??
    'Cambridge Primary and Lower Secondary Campus: Sarbet Vatican, behind the Vatican Embassy. Early Years Campus: South African Campus, Bisrate Gebriel, next to Adot Building. Totot campus: behind World Vision. Addis Ababa, Ethiopia.'
  const email = settings?.email
  const tagline = settings?.footerTagline ?? 'Think Deeply. Create Boldly. Solve Truly.'
  const socials = settings?.socials ?? []

  return (
    <footer className="bg-navy text-pale">
      <div className="woven-rule h-1 w-full" />
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 py-16 sm:px-8 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <Link
            href="/"
            aria-label={`${schoolName}, go to the homepage`}
            className="inline-block rounded-sm transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ochre"
          >
            <Image
              src="/images/logo-footer.webp"
              alt={schoolName}
              width={950}
              height={324}
              className="h-16 w-auto sm:h-[4.5rem]"
            />
          </Link>
          <p className="mt-4 max-w-xs text-sm text-pale/75">{tagline}</p>
          <p lang="am" className="mt-2 text-sm text-ochre">
            ትምህርት ከደብተር ያልፋል
          </p>
        </div>

        <nav aria-label="Footer explore links">
          <p className="font-display text-sm font-semibold uppercase tracking-wider text-ochre">Explore</p>
          <ul className="mt-4 space-y-2.5 text-sm text-pale/80">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="hover:text-white">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Footer program links">
          <p className="font-display text-sm font-semibold uppercase tracking-wider text-ochre">Programmes</p>
          <ul className="mt-4 space-y-2.5 text-sm text-pale/80">
            {PROGRAMS.map((item, i) => (
              <li key={i}>
                <Link href={item.href} className="hover:text-white">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <p className="font-display text-sm font-semibold uppercase tracking-wider text-ochre">Visit & Contact</p>
          <address className="mt-4 space-y-2.5 text-sm text-pale/80 not-italic">
            <p>{address}</p>
            {phoneGroups.map((g, gi) => (
              <div key={gi}>
                {g.label && <p className="text-xs font-semibold uppercase tracking-wider text-pale/50">{g.label}</p>}
                {g.numbers.map((n, i) => (
                  <p key={i}>
                    <a href={`tel:${n.replace(/\s/g, '')}`} className="hover:text-white">
                      {n}
                    </a>
                  </p>
                ))}
              </div>
            ))}
            {email && (
              <p>
                <a href={`mailto:${email}`} className="hover:text-white">
                  {email}
                </a>
              </p>
            )}
            <p>
              <a href="/downloads/nucleus-international-schools-prospectus.pdf" download className="hover:text-white">
                School prospectus (PDF)
              </a>
            </p>
          </address>
          {socials.length > 0 && (
            <div className="mt-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-pale/50">Follow Nucleus</h3>
              <SocialLinks socials={socials} schoolName={schoolName} tone="footer" className="mt-3" />
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-5 py-6 text-xs text-pale/60 sm:px-8 md:flex-row md:items-center md:justify-between">
          <p>© {schoolName}. Teaching the international Cambridge curriculum at Vatican, Addis Ababa.</p>
          <nav aria-label="Legal links">
            <ul className="flex flex-wrap gap-x-6 gap-y-2">
              {LEGAL.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="hover:text-white">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  )
}
