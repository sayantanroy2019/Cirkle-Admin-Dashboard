import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getPlan, returnBillPaymentCashback } from '../../api/plans'
import useAsync from '../../hooks/useAsync'
import { errorMessage } from '../../lib/errors'
import { formatDateTime, formatPaise, fullName, titleCaseOrDash, EVENT_TYPE_LABELS } from '../../lib/format'
import { formatLadder } from '../../lib/discountTiers'
import PageHeader from '../../components/PageHeader'
import Button from '../../components/Button'
import Badge from '../../components/Badge'
import Spinner from '../../components/Spinner'
import DetailList from '../../components/DetailList'
import { Phone } from '../../components/Contact'
import Alert from '../../components/Alert'
import { useCanRefund } from '../../store/authStore'
import { cashbackReturnedLabel, returnCashbackPrompt } from '../../lib/cashbackReturn'

/**
 * One plan (PLANS.md §10.1): what the poster wrote, who they are, and the
 * posting payment as Razorpay recorded it, (slice 2) every paid member with
 * their join payment, and (slice 3) on an invite-only plan every join
 * request with its status. Read-only.
 */
const PAYMENT_TONE = { paid: 'green', created: 'amber', failed: 'red', expired: 'gray', refunded: 'gray' }
const REQUEST_TONE = { pending: 'amber', accepted: 'green', declined: 'red', expired: 'gray' }
const REQUEST_LABEL = { pending: 'Pending', accepted: 'Accepted', declined: 'Declined', expired: 'Expired' }

export default function PlanDetailPage() {
  const { id } = useParams()
  const fetcher = useCallback(() => getPlan(id), [id])
  const { data: plan, loading, error, reload } = useAsync(fetcher)
  // The cashback half of refunding a bill payment (WALLETSHOPS.md §4A.3):
  // the money part is refunded in Razorpay by hand, the cashback part here.
  const canRefund = useCanRefund()
  const [notice, setNotice] = useState(null)
  const [returning, setReturning] = useState(null)

  const returnCashback = async (b) => {
    const reason = window.prompt(returnCashbackPrompt(b.cashback.amountPaise))
    if (reason === null) return
    if (!reason.trim()) { setNotice({ tone: 'error', text: 'A reason is required.' }); return }
    setReturning(b.id); setNotice(null)
    try {
      const result = await returnBillPaymentCashback(id, b.id, reason.trim())
      setNotice({ tone: 'success', text: `Returned ${formatPaise(result.returned.amountPaise)} of cashback to the payer's wallet.` })
      await reload()
    } catch (err) {
      setNotice({ tone: 'error', text: errorMessage(err, "Couldn't return the cashback.") })
    } finally { setReturning(null) }
  }

  if (loading && !plan) return <p className="flex items-center gap-2 py-16 text-sm text-gray-500"><Spinner />Loading plan…</p>
  if (error) {
    return (
      <div className="rounded-xl border border-gray-200 px-6 py-14 text-center">
        <p className="text-sm text-gray-600">{errorMessage(error, "Couldn't load this plan.")}</p>
        <div className="mt-4 flex justify-center gap-3">
          <Button variant="secondary" onClick={reload}>Try again</Button>
          <Button variant="secondary" to="/plans">Back to plans</Button>
        </div>
      </div>
    )
  }

  const p = plan
  const posting = p.posting

  return (
    <>
      <PageHeader title={p.name} description={`${p.venue.name}, ${p.venue.area} · ${p.city.name}`}>
        <div className="flex gap-2">
          <Badge tone={p.accessType === 'open' ? 'green' : 'purple'}>{EVENT_TYPE_LABELS[p.accessType] ?? p.accessType}</Badge>
          <Badge tone={p.status !== 'live' ? 'gray' : p.isPast ? 'gray' : 'green'} dot>{p.status !== 'live' ? titleCaseOrDash(p.status) : p.isPast ? 'Past' : 'Live'}</Badge>
        </div>
      </PageHeader>
      <Link to="/plans" className="text-sm text-gray-500 hover:text-gray-900">← Plans</Link>

      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-900">The plan</h2>
          <DetailList className="mt-2" items={[
            { label: 'Starts', value: formatDateTime(p.startsAt), strong: true },
            { label: 'Ends', value: p.endsAt ? formatDateTime(p.endsAt) : 'Not set' },
            { label: 'Going', value: p.headcount === p.partySize ? `${p.partySize} (the poster's party)` : `${p.headcount} — ${p.partySize} with the poster, ${p.memberCount} joined` },
            { label: 'Discount earned', value: p.discountPct > 0 ? `${p.discountPct}% on the bill` : p.maxDiscountPct > 0 ? 'None yet' : 'None (venue gives no discount)' },
            { label: 'Venue ladder (at posting)', value: formatLadder(p.discountTiers) },
            { label: 'Posted', value: formatDateTime(p.publishedAt ?? p.createdAt) },
            { label: 'Last edited', value: formatDateTime(p.updatedAt) },
          ]} />
          <h3 className="mt-5 text-xs font-semibold tracking-wide text-gray-500 uppercase">Description</h3>
          <p className="mt-1.5 text-sm whitespace-pre-line text-gray-800">{p.description}</p>
          {p.venue.mapUrl && <a href={p.venue.mapUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm text-brand hover:underline">Open venue map ↗</a>}
        </section>

        <div className="space-y-5">
          <section className="rounded-xl border border-gray-200 p-5">
            <h2 className="text-sm font-semibold text-gray-900">Posted by</h2>
            <DetailList className="mt-2" items={[
              { label: 'Name', value: <Link to={`/users/${p.poster.id}`} className="text-brand hover:underline">{fullName(p.poster.firstName, p.poster.lastName)}</Link>, strong: true },
              { label: 'Phone', value: <Phone value={p.poster.phone} /> },
            ]} />
          </section>

          <section className="rounded-xl border border-gray-200 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-900">Posting payment</h2>
              {posting && <Badge tone={PAYMENT_TONE[posting.status] ?? 'gray'} dot>{titleCaseOrDash(posting.status)}</Badge>}
            </div>
            {posting ? (
              <DetailList className="mt-2" items={[
                { label: 'Total charged', value: formatPaise(posting.totalPaise), strong: true },
                { label: 'Tokens', value: `${posting.people} × ${formatPaise(posting.tokenPaise)} = ${formatPaise(posting.basePaise)}` },
                { label: `GST at ${posting.gstPercentage}%`, value: formatPaise(posting.gstPaise) },
                { label: 'Paid at', value: posting.paidAt ? formatDateTime(posting.paidAt) : 'Not paid' },
                { label: 'Method', value: posting.paymentMethod ? titleCaseOrDash(posting.paymentMethod) : null },
                { label: 'Razorpay order', value: posting.razorpayOrderId ? <span className="font-mono text-xs">{posting.razorpayOrderId}</span> : null },
                { label: 'Razorpay payment', value: posting.razorpayPaymentId ? <span className="font-mono text-xs">{posting.razorpayPaymentId}</span> : null },
              ]} />
            ) : <p className="mt-2 text-sm text-gray-500">No payment recorded.</p>}
          </section>
        </div>
      </div>

      {/* Members (PLANS.md §7.3, decision 31): paid joins only, oldest first. */}
      <section className="mt-5 rounded-xl border border-gray-200 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-900">Members</h2>
          <span className="text-xs text-gray-500">{p.memberCount} joined · {p.headcount} going in all</span>
        </div>
        {p.members?.length > 0 ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold tracking-wide text-gray-500 uppercase">
                  <th className="py-2 pr-4">Member</th>
                  <th className="py-2 pr-4">Phone</th>
                  <th className="py-2 pr-4">Party</th>
                  <th className="py-2 pr-4">Paid</th>
                  <th className="py-2 pr-4">When</th>
                  <th className="py-2 pr-4">Pass</th>
                  <th className="py-2">Razorpay payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {p.members.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2 pr-4 font-medium text-gray-900">
                      <Link to={`/users/${m.user.id}`} className="text-brand hover:underline">{fullName(m.user.firstName, m.user.lastName)}</Link>
                    </td>
                    <td className="py-2 pr-4"><Phone value={m.user.phone} /></td>
                    <td className="py-2 pr-4 tabular-nums">{m.people}</td>
                    <td className="py-2 pr-4 tabular-nums">{formatPaise(m.totalPaise)}</td>
                    <td className="py-2 pr-4 text-gray-600">{m.paidAt ? formatDateTime(m.paidAt) : '—'}</td>
                    <td className="py-2 pr-4"><Badge tone={m.scannedAt ? 'green' : 'gray'} dot>{m.scannedAt ? 'Scanned' : 'Not scanned'}</Badge></td>
                    <td className="py-2 font-mono text-xs text-gray-600">{m.razorpayPaymentId ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-2 text-sm text-gray-500">Nobody has joined yet. Only the poster's party is going.</p>
        )}
      </section>

      {notice && <Alert tone={notice.tone} className="mt-5" onDismiss={() => setNotice(null)}>{notice.text}</Alert>}

      {/* The bill at the venue (PLANS.md §7.5, §7.6; slice 4): what the venue entered, the scans, the group's payments, settlement. */}
      {p.bill && (
        <section className="mt-5 rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Bill at the venue <Link to={`/venues/${p.venue.id}/dashboard/${p.id}`} className="ml-2 text-xs font-medium text-brand hover:underline">Open in the venue dashboard</Link></h2>
            <Badge tone={p.bill.settled ? 'green' : p.bill.billPaise === null ? 'gray' : p.bill.differencePaise === 0 ? 'green' : 'amber'} dot>
              {p.bill.settled ? 'Settled' : p.bill.billPaise === null ? 'Not entered' : p.bill.differencePaise === 0 ? 'Balanced' : p.bill.differencePaise > 0 ? `${formatPaise(p.bill.differencePaise)} owed` : `${formatPaise(-p.bill.differencePaise)} over`}
            </Badge>
          </div>
          <div className="mt-2 grid gap-5 lg:grid-cols-2">
            <DetailList items={[
              { label: 'Bill', value: p.bill.billPaise === null ? 'Not entered by the venue yet' : formatPaise(p.bill.billPaise), strong: true },
              { label: 'Entered', value: p.bill.billEnteredAt ? formatDateTime(p.bill.billEnteredAt) : null },
              { label: 'Settled', value: p.bill.billSettledAt ? formatDateTime(p.bill.billSettledAt) : 'Not yet' },
            ]} />
            <DetailList items={[
              { label: 'Passes scanned', value: `${p.bill.partiesScanned} of ${p.bill.partiesTotal}` },
              { label: 'Group discount', value: p.bill.discountPct > 0 ? `${p.bill.discountPct}% · ${p.bill.discountUnlocked ? 'unlocked' : 'locked'}` : 'None' },
              { label: 'Paid by the group', value: `${formatPaise(p.bill.paidPaise)} (${p.bill.paymentCount} ${p.bill.paymentCount === 1 ? 'payment' : 'payments'})`, strong: true },
              { label: 'Discount taken', value: formatPaise(p.bill.discountPaise) },
            ]} />
          </div>
          {p.bill.payments?.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold tracking-wide text-gray-500 uppercase">
                    <th className="py-2 pr-4">Paid by</th>
                    <th className="py-2 pr-4">Phone</th>
                    <th className="py-2 pr-4">Part of bill</th>
                    <th className="py-2 pr-4">Discount</th>
                    <th className="py-2 pr-4">Charged</th>
                    <th className="py-2 pr-4">Cashback</th>
                    <th className="py-2 pr-4">When</th>
                    <th className="py-2">Razorpay payment</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {p.bill.payments.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2 pr-4 font-medium text-gray-900"><Link to={`/users/${b.user.id}`} className="text-brand hover:underline">{fullName(b.user.firstName, b.user.lastName)}</Link></td>
                      <td className="py-2 pr-4"><Phone value={b.user.phone} /></td>
                      <td className="py-2 pr-4 tabular-nums">{formatPaise(b.grossPaise)}</td>
                      <td className="py-2 pr-4 tabular-nums">{b.discountPaise > 0 ? `${formatPaise(b.discountPaise)} (${b.discountPct}%)` : '—'}</td>
                      <td className="py-2 pr-4 tabular-nums font-medium">{formatPaise(b.chargedPaise)}</td>
                      {/* Paid partly with Cirkle cashback (WALLETSHOPS.md §4A.3); Return cashback is the refund's cashback half. */}
                      <td className="py-2 pr-4 tabular-nums">
                        {b.cashbackPaise > 0 ? (
                          <span>
                            {formatPaise(b.cashbackPaise)}
                            {cashbackReturnedLabel(b.cashback) ? (
                              <span className="block text-xs text-gray-500">{cashbackReturnedLabel(b.cashback)}</span>
                            ) : canRefund && b.cashback ? (
                              <span className="mt-1 block"><Button variant="secondary" onClick={() => returnCashback(b)} loading={returning === b.id}>Return cashback</Button></span>
                            ) : null}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="py-2 pr-4 text-gray-600">{formatDateTime(b.paidAt)}</td>
                      <td className="py-2 font-mono text-xs text-gray-600">{b.razorpayPaymentId ?? (b.cashbackPaise > 0 && b.moneyPaise === 0 ? 'Cashback only' : '—')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Join requests (PLANS.md §7.2, §10.1; slice 3): invite-only plans only. Pending ones expire at the start time. */}
      {p.accessType === 'invite_only' && (
        <section className="mt-5 rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Join requests</h2>
            <span className="text-xs text-gray-500">{p.requestCount ?? p.requests?.length ?? 0} in all · {p.pendingRequestCount ?? 0} pending</span>
          </div>
          {p.requests?.length > 0 ? (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold tracking-wide text-gray-500 uppercase">
                    <th className="py-2 pr-4">Requester</th>
                    <th className="py-2 pr-4">Phone</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Requested</th>
                    <th className="py-2">Decided</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {p.requests.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2 pr-4 font-medium text-gray-900">
                        <Link to={`/users/${r.user.id}`} className="text-brand hover:underline">{fullName(r.user.firstName, r.user.lastName)}</Link>
                      </td>
                      <td className="py-2 pr-4"><Phone value={r.user.phone} /></td>
                      <td className="py-2 pr-4"><Badge tone={REQUEST_TONE[r.status] ?? 'gray'} dot>{REQUEST_LABEL[r.status] ?? titleCaseOrDash(r.status)}</Badge></td>
                      <td className="py-2 pr-4 text-gray-600">{formatDateTime(r.createdAt)}</td>
                      <td className="py-2 text-gray-600">{r.decidedAt ? formatDateTime(r.decidedAt) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-2 text-sm text-gray-500">Nobody has asked to join yet.</p>
          )}
        </section>
      )}
    </>
  )
}
