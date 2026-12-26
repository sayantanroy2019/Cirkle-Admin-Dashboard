import { getRevenue, listRevenueByEvent } from '../api/oversight'
import { getPlansRevenue, listPlansRevenueByVenue } from '../api/plans'
import { getCashbackRevenue } from '../api/walletSystems'
import { ruleLabel, kindLabel, monthLabel, spentByKindLine } from '../lib/cashbackRevenue'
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
  // Cashback (WALLETSHOPS.md §11 slice 5): a marketing liability, never revenue.
  const cashback = useAsync(getCashbackRevenue)
  const c = cashback.data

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

      <h2 className="mt-10 mb-1 text-base font-semibold tracking-tight text-gray-900">Cashback</h2>
      <p className="mb-4 text-sm text-gray-500">
        Wallet Cashback is Cirkle's marketing cost, never revenue: what Cirkle has promised users, what they have
        redeemed against tickets and plan bills, what lapsed, and what is still outstanding as Cirkle's liability.
      </p>

      {cashback.loading ? (
        <SummarySkeleton />
      ) : cashback.error ? (
        <div className="rounded-xl border border-gray-200 px-6 py-10 text-center">
          <p className="text-sm text-gray-600">{errorMessage(cashback.error, "Couldn't load the cashback summary.")}</p>
          <Button variant="secondary" className="mt-4" onClick={cashback.reload}>Try again</Button>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Outstanding"
              value={formatPaise(c.totals.outstandingPaise)}
              hint={`${c.totals.walletsWithCashback} ${c.totals.walletsWithCashback === 1 ? 'wallet holds' : 'wallets hold'} cashback · ${formatPaise(c.totals.expiringSoonPaise)} expires within 30 days`}
              emphasis
            />
            <StatCard label="Granted" value={formatPaise(c.totals.grantedPaise)} hint={`${c.totals.grantedCount} ${c.totals.grantedCount === 1 ? 'grant' : 'grants'}, all time`} />
            <StatCard label="Spent" value={formatPaise(c.totals.spentPaise)} hint={spentByKindLine(c.spentByKind, formatPaise)} />
            <StatCard label="Held in checkouts" value={formatPaise(c.totals.heldPaise)} hint="Debited for payments still in progress" />
            <StatCard label="Expired" value={formatPaise(c.totals.expiredPaise)} hint={`${c.totals.expiredCount} ${c.totals.expiredCount === 1 ? 'grant' : 'grants'} lapsed`} />
            <StatCard label="Returned" value={formatPaise(c.totals.returnedPaise)} hint="Put back by an admin on a refund" />
            <StatCard label="Reversed" value={formatPaise(c.totals.reversedPaise)} hint="Grants taken back by an admin" />
            <StatCard label="Released" value={formatPaise(c.totals.releasedPaise)} hint="Given back when a checkout lapsed unpaid" />
          </div>

          <div className="mt-6 grid gap-5 lg:grid-cols-2">
            <section className="rounded-xl border border-gray-200 p-5">
              <h3 className="text-sm font-semibold text-gray-900">By rule</h3>
              <p className="mt-1 text-xs text-gray-500">Where the cashback came from, and how much of each is still live.</p>
              {c.byRule.length === 0 ? (
                <p className="mt-3 text-sm text-gray-500">No cashback granted yet.</p>
              ) : (
                <table className="mt-3 w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-semibold tracking-wide text-gray-500 uppercase">
                      <th className="py-2 pr-4">Rule</th>
                      <th className="py-2 pr-4 text-right">Grants</th>
                      <th className="py-2 pr-4 text-right">Granted</th>
                      <th className="py-2 text-right">Still live</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {c.byRule.map((r) => (
                      <tr key={r.rule}>
                        <td className="py-2 pr-4 text-gray-900">{ruleLabel(r.rule)}</td>
                        <td className="py-2 pr-4 text-right tabular-nums">{r.grantedCount}</td>
                        <td className="py-2 pr-4 text-right tabular-nums">{formatPaise(r.grantedPaise)}</td>
                        <td className="py-2 text-right tabular-nums">{formatPaise(r.remainingPaise)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {c.spentByKind.length > 0 && (
                <p className="mt-4 text-xs text-gray-500">
                  Spent by place: {c.spentByKind.map((k) => `${kindLabel(k.kind)} ${formatPaise(k.spentPaise)} (${k.spentCount})`).join(' · ')}
                </p>
              )}
            </section>

            <section className="rounded-xl border border-gray-200 p-5">
              <h3 className="text-sm font-semibold text-gray-900">By month</h3>
              <p className="mt-1 text-xs text-gray-500">The last twelve months, India time, newest first.</p>
              <table className="mt-3 w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold tracking-wide text-gray-500 uppercase">
                    <th className="py-2 pr-4">Month</th>
                    <th className="py-2 pr-4 text-right">Granted</th>
                    <th className="py-2 pr-4 text-right">Spent</th>
                    <th className="py-2 pr-4 text-right">Expired</th>
                    <th className="py-2 text-right">Returned</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {[...c.byMonth].reverse().map((m) => {
                    const quiet = !m.grantedPaise && !m.spentPaise && !m.expiredPaise && !m.returnedPaise
                    return (
                      <tr key={m.month} className={quiet ? 'text-gray-400' : 'text-gray-900'}>
                        <td className="py-1.5 pr-4">{monthLabel(m.month)}</td>
                        <td className="py-1.5 pr-4 text-right tabular-nums">{formatPaise(m.grantedPaise)}</td>
                        <td className="py-1.5 pr-4 text-right tabular-nums">{formatPaise(m.spentPaise)}</td>
                        <td className="py-1.5 pr-4 text-right tabular-nums">{formatPaise(m.expiredPaise)}</td>
                        <td className="py-1.5 text-right tabular-nums">{formatPaise(m.returnedPaise)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </section>
          </div>
        </>
      )}
    </>
  )
}
