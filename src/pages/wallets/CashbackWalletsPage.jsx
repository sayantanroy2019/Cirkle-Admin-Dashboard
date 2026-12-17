import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { listWallets } from '../../api/walletSystems'
import usePaginatedList from '../../hooks/usePaginatedList'
import useDebouncedValue from '../../hooks/useDebouncedValue'
import { formatDate, formatDateTime, formatPaise, fullName } from '../../lib/format'
import PageHeader from '../../components/PageHeader'
import DataTable from '../../components/DataTable'
import Field from '../../components/Field'
import Button from '../../components/Button'

/**
 * Cashback wallets (WALLETSHOPS.md §6): every user who holds a wallet, with
 * the cashback they can spend and when the next piece expires. A row opens
 * the wallet. Someone with no wallet yet is reached from Users → the person
 * → Cashback wallet, where the first grant creates it.
 */
export default function CashbackWalletsPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 300)
  const list = usePaginatedList(listWallets, { initialFilters: { search: '' }, errorLabel: "Couldn't load the wallets." })
  const { setFilter } = list
  useEffect(() => { setFilter('search', debouncedSearch.trim()) }, [debouncedSearch, setFilter])

  const columns = [
    {
      key: 'holder',
      header: 'Holder',
      className: 'font-medium text-gray-900',
      render: (w) => (
        <>
          <span className="block">{fullName(w.user.firstName, w.user.lastName)}</span>
          <span className="block text-xs font-normal text-gray-500">{w.user.phone ?? '—'}</span>
        </>
      ),
    },
    { key: 'cashback', header: 'Cashback', className: 'text-right tabular-nums', render: (w) => formatPaise(w.cashbackPaise) },
    {
      key: 'expiry',
      header: 'Next expiry',
      render: (w) => (w.nextExpiry ? <span>{formatDate(w.nextExpiry.at)} <span className="text-xs text-gray-500">· {formatPaise(w.nextExpiry.amountPaise)}</span></span> : <span className="text-gray-400">—</span>),
    },
    { key: 'activity', header: 'Last activity', className: 'text-gray-600', render: (w) => formatDateTime(w.lastActivityAt) },
  ]

  return (
    <>
      <PageHeader title="Cashback wallets" description="Every user holding cashback, what they can spend and when it expires. Open a wallet to grant or reverse cashback.">
        <Button variant="secondary" to="/users">Find a user</Button>
      </PageHeader>
      <div className="mb-4 max-w-sm">
        <Field label="Search" placeholder="Name or phone" value={search} onChange={(e) => setSearch(e.target.value)} autoComplete="off" />
      </div>
      <DataTable
        columns={columns}
        rows={list.rows}
        loading={list.loading}
        error={list.error}
        onRetry={list.reload}
        onRowClick={(w) => navigate(`/wallets/${w.user.id}`)}
        emptyTitle={list.filters.search ? 'No wallet matches that search.' : 'No cashback wallets yet.'}
        emptyHint={list.filters.search ? undefined : 'A wallet appears here the first time a user is granted cashback. Open a user from Users to grant the first one.'}
        pagination={{ page: list.page, pageCount: list.pageCount, total: list.total, limit: list.limit, rowCount: list.rows.length, onPageChange: list.setPage }}
      />
    </>
  )
}
