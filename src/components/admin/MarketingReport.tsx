import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import { SECTIONS, runSections } from '@/lib/ga4'
import { ReportSheet, SECTION_KEYS } from './ReportSheet'
import { PrintButton } from './PrintButton'

const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

export async function MarketingReport({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  // Custom admin views are NOT protected by Payload: check the login here.
  if (!req.user) redirect('/admin/login?redirect=/admin/marketing-report')

  const q = searchParams ?? {}
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Addis_Ababa' })
  const from = isDate(q.from) ? q.from : '2026-12-10'
  const to = isDate(q.to) ? q.to : today
  const source = q.source === 'all' ? '' : 'diplomatcorner'
  const picked = SECTION_KEYS.filter((k) => !q.run || q[k] === 'on')

  let data: Awaited<ReturnType<typeof runSections>> = []
  let error = ''
  try {
    data = await runSections(picked, from, to, source)
  } catch (e) {
    error = e instanceof Error ? e.message : 'Could not load the numbers.'
  }

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={req.payload}
      permissions={permissions}
      searchParams={searchParams}
      user={req.user}
      visibleEntities={visibleEntities}
    >
      <Gutter>
        <form method="get" className="rep-controls" style={{ margin: '24px 0', display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
          <input type="hidden" name="run" value="1" />
          <label>
            From <input type="date" name="from" defaultValue={from} />
          </label>
          <label>
            To <input type="date" name="to" defaultValue={to} />
          </label>
          <label>
            Visitors{' '}
            <select name="source" defaultValue={source || 'all'}>
              <option value="diplomatcorner">Diplomat Corner</option>
              <option value="all">All website</option>
            </select>
          </label>
          <fieldset style={{ width: '100%', display: 'flex', flexWrap: 'wrap', gap: 14 }}>
            <legend>Include in the report</legend>
            {SECTION_KEYS.map((k) => (
              <label key={k}>
                <input type="checkbox" name={k} defaultChecked={picked.includes(k)} /> {SECTIONS[k].title}
              </label>
            ))}
          </fieldset>
          <button type="submit">Update report</button>
          {!error && <PrintButton />}
        </form>
        {error ? <p role="alert">{error}</p> : <ReportSheet data={data} from={from} to={to} source={source} />}
      </Gutter>
    </DefaultTemplate>
  )
}
