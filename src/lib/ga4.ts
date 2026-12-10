import { createSign } from 'node:crypto'

/** Read-only GA4 Data API. GA4_SERVICE_ACCOUNT_B64 = base64 of the claude-reader key JSON. */
const PROPERTY = '568946238'
const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url')

async function accessToken(): Promise<string> {
  const raw = process.env.GA4_SERVICE_ACCOUNT_B64
  if (!raw) throw new Error('The Analytics key (GA4_SERVICE_ACCOUNT_B64) is not set on the server.')
  const key = JSON.parse(Buffer.from(raw, 'base64').toString())
  const now = Math.floor(Date.now() / 1000)
  const body = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: key.client_email,
    scope: 'https://www.googleapis.com/auth/analytics.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`
  const sig = createSign('RSA-SHA256').update(body).sign(key.private_key, 'base64url')
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${body}.${sig}` }),
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`Google sign-in failed (${res.status}).`)
  return (await res.json()).access_token
}

export const SECTIONS = {
  summary: { title: 'Visits at a glance', dims: [], metrics: ['sessions', 'engagedSessions', 'totalUsers'] },
  actions: { title: 'Registrations and enquiries', dims: ['eventName'], metrics: ['eventCount'] },
  campaigns: { title: 'Campaigns and designs', dims: ['sessionCampaignName', 'sessionMedium', 'sessionManualAdContent'], metrics: ['sessions', 'engagedSessions'] },
  daily: { title: 'Visits by day', dims: ['date'], metrics: ['sessions'] },
  devices: { title: 'Devices', dims: ['deviceCategory'], metrics: ['sessions'] },
  countries: { title: 'Countries', dims: ['country'], metrics: ['sessions'] },
  pages: { title: 'Most viewed pages', dims: ['pagePath'], metrics: ['screenPageViews'] },
} as const

export type SectionKey = keyof typeof SECTIONS

export const LABELS: Record<string, string> = {
  sessions: 'Visits',
  engagedSessions: 'Engaged visits',
  totalUsers: 'People',
  eventName: 'Action',
  eventCount: 'Count',
  sessionCampaignName: 'Campaign',
  sessionMedium: 'Type',
  sessionManualAdContent: 'Design',
  date: 'Date',
  deviceCategory: 'Device',
  country: 'Country',
  pagePath: 'Page',
  screenPageViews: 'Views',
  sign_up: 'Registrations',
  generate_lead: 'Enquiries',
}

export async function runSections(keys: SectionKey[], from: string, to: string, source: string) {
  const token = await accessToken()
  return Promise.all(
    keys.map(async (key) => {
      const s = SECTIONS[key]
      const filters: object[] = []
      if (source) filters.push({ filter: { fieldName: 'sessionSource', stringFilter: { value: source } } })
      if (key === 'actions') filters.push({ filter: { fieldName: 'eventName', inListFilter: { values: ['sign_up', 'generate_lead'] } } })
      const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${PROPERTY}:runReport`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateRanges: [{ startDate: from, endDate: to }],
          dimensions: s.dims.map((name) => ({ name })),
          metrics: s.metrics.map((name) => ({ name })),
          dimensionFilter: filters.length ? { andGroup: { expressions: filters } } : undefined,
          orderBys: key === 'daily' ? [{ dimension: { dimensionName: 'date' } }] : [{ metric: { metricName: s.metrics[0] }, desc: true }],
          limit: key === 'daily' ? 400 : 15,
        }),
        cache: 'no-store',
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error?.message || `Analytics error (${res.status}).`)
      type Cell = { value: string }
      const rows: string[][] = (json.rows ?? []).map((r: { dimensionValues?: Cell[]; metricValues: Cell[] }) =>
        [...(r.dimensionValues ?? []), ...r.metricValues].map((c) => c.value),
      )
      return { key, title: s.title, head: [...s.dims, ...s.metrics].map((h) => LABELS[h]), rows }
    }),
  )
}
