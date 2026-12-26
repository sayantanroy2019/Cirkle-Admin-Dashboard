import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { listVenues } from '../../api/plans'
import { listCities } from '../../api/reference'
import useAsync from '../../hooks/useAsync'
import { useIsAdministrative } from '../../store/authStore'
import { errorMessage } from '../../lib/errors'
import { formatDateTime } from '../../lib/format'
import { formatLadder } from '../../lib/discountTiers'
import { describeCashbackRule } from '../../lib/cashbackRule'
import PageHeader from '../../components/PageHeader'
import DataTable from '../../components/DataTable'
import FilterBar from '../../components/FilterBar'
import Select from '../../components/Select'
import Field from '../../components/Field'
import Button from '../../components/Button'
import Badge from '../../components/Badge'
import { Phone } from '../../components/Contact'

/**
 * Partner venues (PLANS.md §10.2): the only places a user can post a plan.
 * A short list, so it is fetched once and filtered here. Creating and
 * editing is administrative-only; BD admins can read.
 */
const ACTIVE_OPTIONS = [{ id: 'true', label: 'Active' }, { id: 'false', label: 'Inactive' }]
const fetchAll = () => listVenues()

export default function PartnerVenuesPage() {
  const navigate = useNavigate()
  const canEdit = useIsAdministrative()
  const { data: venues, loading, error, reload } = useAsync(fetchAll, [])
  const { data: cities } = useAsync(listCities, [])
  const [filters, setFilters] = useState({ cityId: '', active: '', q: '' })
  const hasFilters = Object.values(filters).some(Boolean)

  const rows = useMemo(() => {
    const q = filters.q.trim().toLowerCase()
    return (venues ?? []).filter((v) =>
      (!filters.cityId || v.city.id === filters.cityId)
      && (!filters.active || String(v.isActive) === filters.active)
      && (!q || v.name.toLowerCase().includes(q) || v.area.toLowerCase().includes(q)))
  }, [venues, filters])

  const columns = [
    { key: 'name', header: 'Venue', className: 'font-medium text-gray-900', render: (v) => <span>{v.name}<span className="ml-2 text-xs font-normal text-gray-500">{v.area}</span></span> },
    { key: 'city', header: 'City', render: (v) => v.city.name },
    { key: 'ladder', header: 'Discount ladder', render: (v) => <span className="text-gray-700">{formatLadder(v.discountTiers)}</span> },
    { key: 'cashback', header: 'Cashback', render: (v) => <span className={v.cashback ? 'text-gray-700' : 'text-gray-400'}>{describeCashbackRule(v.cashback)}</span> },
    { key: 'phone', header: 'Login phone', render: (v) => <Phone value={v.loginPhone} /> },
    { key: 'login', header: 'Last login', render: (v) => v.lastLoginAt ? formatDateTime(v.lastLoginAt) : <span className="text-gray-400">Never</span> },
    { key: 'plans', header: 'Live plans', className: 'tabular-nums', render: (v) => v.planCount ?? 0 },
    { key: 'status', header: 'Status', render: (v) => <Badge tone={v.isActive ? 'green' : 'gray'} dot>{v.isActive ? 'Active' : 'Inactive'}</Badge> },
    { key: 'updated', header: 'Updated', render: (v) => formatDateTime(v.updatedAt) },
    { key: 'dashboard', header: '', render: (v) => <Link to={`/venues/${v.id}/dashboard`} onClick={(e) => e.stopPropagation()} className="text-sm font-medium text-brand hover:underline whitespace-nowrap">Dashboard</Link> },
  ]

  return (
    <>
      <PageHeader title="Partner venues" description="Where plans can be posted. A venue may carry a group discount ladder for a plan's party, and a cashback rule for members who pay the bill through Cirkle; without them it gives neither.">
        {canEdit && <Button to="/venues/new">Add venue</Button>}
      </PageHeader>

      <FilterBar columns={3} showClear={hasFilters} onClear={() => setFilters({ cityId: '', active: '', q: '' })}>
        <Select label="City" value={filters.cityId} onChange={(e) => setFilters((f) => ({ ...f, cityId: e.target.value }))} options={cities ?? []} placeholder="All cities" />
        <Select label="Status" value={filters.active} onChange={(e) => setFilters((f) => ({ ...f, active: e.target.value }))} options={ACTIVE_OPTIONS} placeholder="Active and inactive" />
        <Field label="Search" value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} placeholder="Name or area" />
      </FilterBar>

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        error={error ? errorMessage(error, "Couldn't load partner venues.") : ''}
        onRetry={reload}
        onRowClick={(v) => navigate(`/venues/${v.id}`)}
        loadingLabel="Loading venues…"
        emptyTitle={hasFilters ? 'No venues match.' : 'No partner venues yet.'}
        emptyHint={hasFilters ? 'Try clearing the filters.' : canEdit ? 'Add the first venue so users have somewhere to post a plan.' : 'An administrative admin adds venues.'}
      />
    </>
  )
}
