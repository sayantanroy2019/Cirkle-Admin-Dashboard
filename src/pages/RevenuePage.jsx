import { getRevenue, listRevenueByEvent } from '../api/oversight'
import { getPlansRevenue, listPlansRevenueByVenue } from '../api/plans'
import usePaginatedList from '../hooks/usePaginatedList'
import useAsync from '../hooks/useAsync'
import { errorMessage } from '../lib/errors'
import { formatDateTime, formatPaise } from '../lib/format'
import PageHeader from '../components/PageHeader'
import DataTable from '../components/DataTable'
import Button from '../components/Button'
import Alert from '../components/Alert'
import Badge from '../components/Badge'

/** The headline numbers get more visual weight than anything else in the portal. */
function StatCard({ label, value, hint, emphasis = false }) {
  return (
    <div
      className={`rounded-xl border p-4 ${
        emphasis ? 'border-brand/30 bg-brand-light/40' : 'border-gray-200'
      }`}
    >
      <p className="text-xs font-medium tracking-wide text-gray-500 uppercase">{label}</p>
      <p
        className={`mt-1.5 tabular-nums ${
          emphasis ? 'text-2xl font-semibold text-brand' : 'text-xl font-semibold text-gray-900'
        }`}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  )
}

function SummarySkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="rounded-xl border border-gray-200 p-4">
          <div className="h-3 w-20 animate-pulse rounded bg-gray-100" />
          <div className="mt-2.5 h-6 w-24 animate-pulse rounded bg-gray-100" />
        </div>
      ))}
    </div>
  )
}

export default function RevenuePage() {
  const summary = useAsync(getRevenue)
  const byEvent = usePaginatedList(listRevenueByEvent, {
    errorLabel: "Couldn't load per-event revenue.",
  })
  // Plans (PLANS.md §14 slice 5): tokens are Cirkle's, bill payments are the venues'.
  const plans = useAsync(getPlansRevenue)
  const byVenue = usePaginatedList(listPlansRevenueByVenue, {
    errorLabel: "Couldn't load per-venue plan revenue.",
  })

  const columns = [
    {
      key: 'event',
      header: 'Event',
      className: 'font-medium text-gray-900',
      render: (r) => (
        <span>
          {r.eventName}
          {r.eventStartsAt && (
            <span className="block text-xs font-normal text-gray-500">
              {formatDateTime(r.eventStartsAt)}
            </span>
          )}
        </span>
      ),
    },
    { key: 'gross', header: 'Gross', className: 'tabular-nums', render: (r) => formatPaise(r.grossPaise) },
    {
      key: 'discounts',
      header: 'Discounts',
      className: 'tabular-nums',
      render: (r) => (r.discountsPaise ? `− ${formatPaise(r.discountsPaise)}` : formatPaise(0)),
    },
    { key: 'net', header: 'Net (pre-GST)', className: 'tabular-nums', render: (r) => formatPaise(r.netBeforeGstPaise) },
    { key: 'gst', header: 'GST', className: 'tabular-nums', render: (r) => formatPaise(r.gstCollectedPaise) },
    {
      key: 'collected',
      header: 'Collected',
      className: 'font-semibold text-gray-900 tabular-nums',
      render: (r) => formatPaise(r.totalCollectedPaise),
    },
    {
      key: 'refunded',
      header: 'Refunded',
      className: 'tabular-nums',
      render: (r) =>
        r.refundedPaise ? (
          <span className="text-gray-900">{formatPaise(r.refundedPaise)}</span>
        ) : (
          <span className="text-gray-400">—</span>
        ),
    },
    { key: 'orders', header: 'Paid orders', className: 'tabular-nums', render: (r) => r.paidOrderCount },
    { key: 'tickets', header: 'Tickets', className: 'tabular-nums', render: (r) => r.ticketsSold },
  ]

  const venueColumns = [
    {
      key: 'venue', header: 'Venue', className: 'font-medium text-gray-900',
      render: (r) => (
        <span>
          {r.venueName}
          {!r.isActive && <Badge tone="gray" className="ml-2">Inactive</Badge>}
          <span className="block text-xs font-normal text-gray-500">{r.venueArea} · {r.city.name}</span>
        </span>
      ),
    },
    {
      key: 'plans', header: 'Plans', className: 'tabular-nums',
      render: (r) => r.pastPlanCount ? <span>{r.planCount} <span className="text-xs text-gray-500">({r.pastPlanCount} past)</span></span> : r.planCount,
    },
    { key: 'tokens', header: 'Tokens collected', className: 'font-semibold text-gray-900 tabular-nums', render: (r) => formatPaise(r.tokens.totalPaise) },
    { key: 'gst', header: 'GST', className: 'tabular-nums', render: (r) => formatPaise(r.tokens.gstPaise) },
    {
      key: 'tokenPayments', header: 'Token payments', className: 'tabular-nums',
      render: (r) => r.tokens.paymentCount ? <span>{r.tokens.paymentCount} <span className="text-xs text-gray-500">({r.tokens.postCount} posts, {r.tokens.joinCount} joins)</span></span> : 0,
    },
    { key: 'bills', header: 'Bills paid', className: 'tabular-nums', render: (r) => r.bills.chargedPaise ? formatPaise(r.bills.chargedPaise) : <span className="text-gray-400">—</span> },
    { key: 'discounts', header: 'Discounts', className: 'tabular-nums', render: (r) => r.bills.discountPaise ? `− ${formatPaise(r.bills.discountPaise)}` : <span className="text-gray-400">—</span> },
    {
      key: 'settled', header: 'Settled',
      render: (r) => r.bills.plansBilled || r.bills.plansUnsettled ? (
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          {r.bills.plansSettled} of {r.bills.plansBilled}
          {r.bills.plansUnsettled > 0 && <Badge tone="amber">{r.bills.plansUnsettled} waiting</Badge>}
        </span>
      ) : <span className="text-gray-400">—</span>,
    },
  ]

  const s = summary.data
  const p = plans.data

  return (
    <>
      <PageHeader
        title="Revenue"
        description="Counted from paid orders only. Refunds are shown separately, never netted into the totals."
      />

      {summary.loading ? (
        <SummarySkeleton />
      ) : summary.error ? (
        <div className="rounded-xl border border-gray-200 px-6 py-10 text-center">
          <p className="text-sm text-gray-600">
            {errorMessage(summary.error, "Couldn't load the revenue summary.")}
          </p>
          <Button variant="secondary" className="mt-4" onClick={summary.reload}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Gross" value={formatPaise(s.grossPaise)} hint="Before discounts" />
            <StatCard
              label="Discounts"
              value={s.discountsPaise ? `− ${formatPaise(s.discountsPaise)}` : formatPaise(0)}
              hint="Coupons applied"
            />
            <StatCard label="Net before GST" value={formatPaise(s.netBeforeGstPaise)} hint="Gross − discounts" />
            <StatCard label="GST collected" value={formatPaise(s.gstCollectedPaise)} />
            <StatCard
              label="Total collected"
              value={formatPaise(s.totalCollectedPaise)}
              hint="What actually hit Razorpay"
              emphasis
            />
            <StatCard
              label="Refunded"
              value={formatPaise(s.refundedPaise)}
              hint="Not deducted above"
            />
            <StatCard label="Paid orders" value={s.paidOrderCount} />
            <StatCard label="Tickets sold" value={s.ticketsSold} />
          </div>

          {s.refundedPaise > 0 && (
            <Alert tone="warning" className="mt-4">
              Collected <strong>{formatPaise(s.totalCollectedPaise)}</strong> · Refunded{' '}
              <strong>{formatPaise(s.refundedPaise)}</strong>. Refunds are reported alongside
              rather than subtracted, so neither figure hides the other.
            </Alert>
          )}
        </>
      )}

      <h2 className="mt-8 mb-1 text-base font-semibold tracking-tight text-gray-900">
        By event
      </h2>
      <p className="mb-4 text-sm text-gray-500">The same breakdown per event.</p>

      <DataTable
        columns={columns}
        rows={byEvent.rows}
        loading={byEvent.loading}
        error={byEvent.error}
        onRetry={byEvent.reload}
        loadingLabel="Loading per-event revenue…"
        emptyTitle="No events yet."
        pagination={{
          page: byEvent.page,
          pageCount: byEvent.pageCount,
          total: byEvent.total,
          limit: byEvent.limit,
          rowCount: byEvent.rows.length,
          onPageChange: byEvent.setPage,
        }}
      />

      <h2 className="mt-10 mb-1 text-base font-semibold tracking-tight text-gray-900">Plans</h2>
      <p className="mb-4 text-sm text-gray-500">
        Tokens are Cirkle's: the per-person amount to post or join a plan, GST on top. Bill payments are the
        venue's money passed through Cirkle; nothing is added on them and they are never counted with the tokens.
      </p>

      {plans.loading ? (
        <SummarySkeleton />
      ) : plans.error ? (
        <div className="rounded-xl border border-gray-200 px-6 py-10 text-center">
          <p className="text-sm text-gray-600">{errorMessage(plans.error, "Couldn't load the plans summary.")}</p>
          <Button variant="secondary" className="mt-4" onClick={plans.reload}>Try again</Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Tokens collected"
            value={formatPaise(p.tokens.totalPaise)}
            hint={`${p.tokens.paymentCount} payments · ${p.tokens.postCount} posts, ${p.tokens.joinCount} joins`}
            emphasis
          />
          <StatCard label="Tokens before GST" value={formatPaise(p.tokens.basePaise)} hint={`${p.tokens.people} people`} />
          <StatCard label="GST on tokens" value={formatPaise(p.tokens.gstPaise)} />
          <StatCard label="Tokens refunded" value={formatPaise(p.tokens.refundedPaise)} hint="Not deducted above" />
          <StatCard
            label="Bills paid through Cirkle"
            value={formatPaise(p.bills.chargedPaise)}
            hint={`${p.bills.paymentCount} payments · owed to the venues, not revenue`}
          />
          <StatCard
            label="Group discounts"
            value={p.bills.discountPaise ? `− ${formatPaise(p.bills.discountPaise)}` : formatPaise(0)}
            hint="Borne by the venues"
          />
          <StatCard label="Bills entered" value={formatPaise(p.bills.billedPaise)} hint={`${p.bills.plansBilled} plans · ${p.plans.past} past plans in all`} />
          <StatCard
            label="Bills settled"
            value={`${p.bills.plansSettled} of ${p.bills.plansBilled}`}
            hint={p.bills.plansUnsettled ? `${p.bills.plansUnsettled} past ${p.bills.plansUnsettled === 1 ? 'plan' : 'plans'} awaiting settlement` : 'Nothing awaiting settlement'}
          />
        </div>
      )}

      <h3 className="mt-8 mb-1 text-sm font-semibold tracking-tight text-gray-900">By venue</h3>
      <p className="mb-4 text-sm text-gray-500">The same lines per partner venue, busiest first. What a venue is owed is its bills paid, once payouts are decided.</p>

      <DataTable
        columns={venueColumns}
        rows={byVenue.rows}
        loading={byVenue.loading}
        error={byVenue.error}
        onRetry={byVenue.reload}
        loadingLabel="Loading per-venue plan revenue…"
        emptyTitle="No partner venues yet."
        pagination={{
          page: byVenue.page,
          pageCount: byVenue.pageCount,
          total: byVenue.total,
          limit: byVenue.limit,
          rowCount: byVenue.rows.length,
          onPageChange: byVenue.setPage,
        }}
      />
    </>
  )
}
