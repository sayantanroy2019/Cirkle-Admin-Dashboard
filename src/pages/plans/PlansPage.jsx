import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { listPlans } from '../../api/plans'
import { listCities } from '../../api/reference'
import usePaginatedList from '../../hooks/usePaginatedList'
import useAsync from '../../hooks/useAsync'
import useDebouncedValue from '../../hooks/useDebouncedValue'
import { formatDateTime, formatPaise, fullName, EVENT_TYPE_LABELS } from '../../lib/format'
import PageHeader from '../../components/PageHeader'
import DataTable from '../../components/DataTable'
import FilterBar from '../../components/FilterBar'
import Select from '../../components/Select'
import Field from '../../components/Field'
import Badge from '../../components/Badge'

/**
 * Plans oversight (PLANS.md §10.1): every live plan, who posted it, at which
 * venue, how many are going and what the poster paid. Read-only for both
 * roles; the poster's phone comes masked for BD admins from the server.
 */
const ACCESS_OPTIONS = [{ id: 'open', label: 'Open' }, { id: 'invite_only', label: 'Invite-only' }]
const WHEN_OPTIONS = [{ id: 'upcoming', label: 'Upcoming' }, { id: 'past', label: 'Past' }, { id: 'all', label: 'Upcoming and past' }]
const BILL_OPTIONS = [{ id: 'settled', label: 'Settled' }, { id: 'unsettled', label: 'Awaiting settlement' }]

/** The bill at the venue in one cell (PLANS.md §7.6): nothing before the plan happens, then where it stands. */
function BillCell({ plan }) {
  const b = plan.bill
  if (!b || (b.billPaise === null && !b.paymentCount)) return <span className="text-gray-400">{plan.isPast ? 'Not entered' : '—'}</span>
  if (b.settled) return <Badge tone="green">Settled</Badge>
  if (b.billPaise === null) return <Badge tone="amber">{formatPaise(b.grossPaidPaise)} paid · no bill yet</Badge>
  if (b.differencePaise > 0) return <Badge tone="amber">{formatPaise(b.differencePaise)} owed</Badge>
  if (b.differencePaise < 0) return <Badge tone="red">{formatPaise(-b.differencePaise)} over</Badge>
  return <Badge tone="amber">Balanced, not settled</Badge>
}

// 'all' is a UI value; the API filters only when `when` is upcoming|past.
const mapFilters = (f) => ({ ...f, when: f.when === 'all' ? '' : f.when })

export default function PlansPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { data: cities } = useAsync(listCities, [])
  const list = usePaginatedList(listPlans, {
    initialFilters: { cityId: '', accessType: '', when: 'upcoming', bill: '', q: '', venueId: params.get('venueId') ?? '' },
    mapFilters,
    errorLabel: "Couldn't load plans.",
  })
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 300)
  useEffect(() => { list.setFilter('q', debouncedSearch) }, [debouncedSearch]) // eslint-disable-line react-hooks/exhaustive-deps

  const columns = [
    {
      key: 'plan', header: 'Plan', className: 'font-medium text-gray-900',
      render: (p) => (
        <span>
          {p.name}
          <span className="block text-xs font-normal text-gray-500">{p.venue.name} · {p.venue.area}</span>
        </span>
      ),
    },
    { key: 'poster', header: 'Posted by', render: (p) => fullName(p.poster.firstName, p.poster.lastName) },
    {
      key: 'when', header: 'When',
      render: (p) => (
        <span className="whitespace-nowrap">
          {formatDateTime(p.startsAt)}
          {p.isPast && <Badge tone="gray" className="ml-2">Past</Badge>}
        </span>
      ),
    },
    {
      key: 'access', header: 'Access',
      render: (p) => (
        <span className="inline-flex items-center gap-1.5">
          <Badge tone={p.accessType === 'open' ? 'green' : 'purple'}>{EVENT_TYPE_LABELS[p.accessType] ?? p.accessType}</Badge>
          {p.pendingRequestCount > 0 && <Badge tone="amber">{p.pendingRequestCount} pending</Badge>}
        </span>
      ),
    },
    {
      key: 'party', header: 'Going', className: 'tabular-nums',
      render: (p) => p.headcount === p.partySize ? p.headcount : <span>{p.headcount} <span className="text-xs text-gray-500">({p.partySize} with the poster)</span></span>,
    },
    { key: 'discount', header: 'Discount', className: 'tabular-nums', render: (p) => p.discountPct > 0 ? `${p.discountPct}%` : p.maxDiscountPct > 0 ? <span className="text-gray-400">— (up to {p.maxDiscountPct}%)</span> : <span className="text-gray-400">None</span> },
    { key: 'paid', header: 'Poster paid', className: 'tabular-nums', render: (p) => formatPaise(p.postTotalPaise) },
    { key: 'bill', header: 'Bill', render: (p) => <BillCell plan={p} /> },
    { key: 'city', header: 'City', render: (p) => p.city.name },
  ]

  return (
    <>
      <PageHeader title="Plans" description="Plans users have posted at partner venues. Open one for the poster's contact, the payments, the requests and the bill." />

      <FilterBar columns={4} showClear={list.hasFilters || !!search} onClear={() => { list.clearFilters(); setSearch('') }}>
        <Select label="When" value={list.filters.when} onChange={(e) => list.setFilter('when', e.target.value)} options={WHEN_OPTIONS} />
        <Select label="City" value={list.filters.cityId} onChange={(e) => list.setFilter('cityId', e.target.value)} options={cities ?? []} placeholder="All cities" />
        <Select label="Access" value={list.filters.accessType} onChange={(e) => list.setFilter('accessType', e.target.value)} options={ACCESS_OPTIONS} placeholder="Open and invite-only" />
        <Select label="Bill" value={list.filters.bill} onChange={(e) => list.setFilter('bill', e.target.value)} options={BILL_OPTIONS} placeholder="Any" />
        <Field label="Search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Plan, poster or venue" />
      </FilterBar>

      <DataTable
        columns={columns}
        rows={list.rows}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        onRowClick={(p) => navigate(`/plans/${p.id}`)}
        loadingLabel="Loading plans…"
        emptyTitle={list.hasFilters || search ? 'No plans match.' : 'No plans posted yet.'}
        emptyHint={list.hasFilters || search ? 'Try clearing the filters.' : 'Plans appear here the moment a poster pays.'}
        pagination={{ page: list.page, pageCount: list.pageCount, total: list.total, limit: list.limit, rowCount: list.rows.length, onPageChange: list.setPage }}
      />
    </>
  )
}
