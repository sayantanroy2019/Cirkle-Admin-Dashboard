import { useCallback } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { getVenueDashboard } from '../../api/plans'
import useAsync from '../../hooks/useAsync'
import { errorMessage } from '../../lib/errors'
import { formatDateTime, formatPaise } from '../../lib/format'
import { peopleText, settlementText, settlementTone } from '../../lib/venueDashboard'
import PageHeader from '../../components/PageHeader'
import DataTable from '../../components/DataTable'
import Button from '../../components/Button'
import Badge from '../../components/Badge'
import Spinner from '../../components/Spinner'

/**
 * A partner venue's dashboard inside the admin portal (PLANS.md §10.3;
 * founder's call, 17 Dec 2026): the venue's plans exactly as its own app
 * lists them, by Today, Upcoming and Past. Open a plan to see the parties,
 * the bill and the settlement check, and to act for the venue.
 */
const TABS = [{ id: 'today', label: 'Today' }, { id: 'upcoming', label: 'Upcoming' }, { id: 'past', label: 'Past' }]

export default function VenueDashboardPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const when = TABS.some((t) => t.id === params.get('when')) ? params.get('when') : 'today'
  const fetcher = useCallback(() => getVenueDashboard(id, when), [id, when])
  const { data, loading, error, reload } = useAsync(fetcher)
  const venue = data?.venue

  const columns = [
    {
      key: 'plan', header: 'Plan', className: 'font-medium text-gray-900',
      render: (p) => <span>{p.name}<span className="block text-xs font-normal text-gray-500">by {p.poster.firstName ?? 'a member'}</span></span>,
    },
    { key: 'when', header: 'When', render: (p) => <span className="whitespace-nowrap">{formatDateTime(p.startsAt)}</span> },
    { key: 'coming', header: 'Coming', className: 'tabular-nums', render: (p) => peopleText(p.headcount) },
    { key: 'scans', header: 'Scanned', className: 'tabular-nums', render: (p) => `${p.partiesScanned} of ${p.partiesTotal}` },
    {
      key: 'discount', header: 'Discount',
      render: (p) => p.discountPct > 0 ? <span>{p.discountPct}% <span className="text-xs text-gray-500">· {p.discountUnlocked ? 'unlocked' : 'locked'}</span></span> : <span className="text-gray-400">None</span>,
    },
    { key: 'bill', header: 'Bill', className: 'tabular-nums', render: (p) => p.billPaise === null ? <span className="text-gray-400">—</span> : formatPaise(p.billPaise) },
    { key: 'paid', header: 'Paid', className: 'tabular-nums', render: (p) => p.paidPaise ? formatPaise(p.paidPaise) : <span className="text-gray-400">—</span> },
    { key: 'settlement', header: 'Settlement', render: (p) => <Badge tone={settlementTone(p)} dot>{settlementText(p)}</Badge> },
  ]

  if (loading && !data) return <p className="flex items-center gap-2 py-16 text-sm text-gray-500"><Spinner />Loading the venue dashboard…</p>
  if (error && !data) {
    return (
      <div className="rounded-xl border border-gray-200 px-6 py-14 text-center">
        <p className="text-sm text-gray-600">{errorMessage(error, "Couldn't load the venue dashboard.")}</p>
        <div className="mt-4 flex justify-center gap-3">
          <Button variant="secondary" onClick={reload}>Try again</Button>
          <Button variant="secondary" to="/venues">Back to venues</Button>
        </div>
      </div>
    )
  }

  return (
    <>
      <PageHeader title={`${venue.name} · dashboard`} description={`${venue.area} · ${venue.city.name}. The venue's plans as its own dashboard shows them.`}>
        <Button variant="secondary" to={`/venues/${id}`}>Venue details</Button>
      </PageHeader>
      <Link to="/venues" className="text-sm text-gray-500 hover:text-gray-900">← Partner venues</Link>

      <div className="mt-4 inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1" role="tablist" aria-label="Which plans">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={when === t.id} onClick={() => setParams({ when: t.id })}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${when === t.id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        <DataTable
          columns={columns}
          rows={data.plans}
          loading={loading}
          error={error ? errorMessage(error, "Couldn't load the plans.") : ''}
          onRetry={reload}
          onRowClick={(p) => navigate(`/venues/${id}/dashboard/${p.id}`)}
          loadingLabel="Loading plans…"
          emptyTitle={when === 'today' ? 'No plans at this venue today.' : when === 'upcoming' ? 'No upcoming plans at this venue.' : 'No past plans at this venue.'}
          emptyHint="Plans appear here the moment a poster pays."
        />
      </div>
    </>
  )
}
