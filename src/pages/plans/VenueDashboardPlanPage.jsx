import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getVenueDashboardPlan, setVenueDashboardBill, settleVenueDashboardBill } from '../../api/plans'
import useAsync from '../../hooks/useAsync'
import { useIsAdministrative } from '../../store/authStore'
import { errorMessage, conflictCode } from '../../lib/errors'
import { formatDateTime, formatPaise, paiseToRupeeInput, rupeeInputToPaise } from '../../lib/format'
import { peopleText, scansText, settlementText, settlementTone, canSettle } from '../../lib/venueDashboard'
import PageHeader from '../../components/PageHeader'
import Button from '../../components/Button'
import Badge from '../../components/Badge'
import Alert from '../../components/Alert'
import Spinner from '../../components/Spinner'
import DetailList from '../../components/DetailList'

/**
 * One plan on a venue's dashboard, inside the admin portal (PLANS.md §10.3;
 * founder's call, 17 Dec 2026): the parties and whether each pass was
 * scanned, the discount, the bill, the group's payments and the settlement
 * check, exactly as the venue sees them. An administrative admin can enter
 * or correct the bill and mark it settled on the venue's behalf; both are
 * audited and follow the venue's rules (settle only when the check
 * balances). Scanning stays with the venue.
 */
export default function VenueDashboardPlanPage() {
  const { id: venueId, planId } = useParams()
  const canAct = useIsAdministrative()
  const fetcher = useCallback(() => getVenueDashboardPlan(venueId, planId), [venueId, planId])
  const { data, loading, error, reload } = useAsync(fetcher)
  const [billInput, setBillInput] = useState(null)   // null = not editing
  const [billError, setBillError] = useState('')
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState(null)

  if (loading && !data) return <p className="flex items-center gap-2 py-16 text-sm text-gray-500"><Spinner />Loading plan…</p>
  if (error && !data) {
    return (
      <div className="rounded-xl border border-gray-200 px-6 py-14 text-center">
        <p className="text-sm text-gray-600">{errorMessage(error, "Couldn't load this plan.")}</p>
        <div className="mt-4 flex justify-center gap-3">
          <Button variant="secondary" onClick={reload}>Try again</Button>
          <Button variant="secondary" to={`/venues/${venueId}/dashboard`}>Back to the dashboard</Button>
        </div>
      </div>
    )
  }

  const { venue, plan } = data
  const hasBill = plan.billPaise !== null && plan.billPaise !== undefined
  const editing = billInput !== null

  const saveBill = async (e) => {
    e.preventDefault()
    const paise = rupeeInputToPaise(billInput)
    if (paise === null) { setBillError('Enter the bill in rupees.'); return }
    setBillError('')
    setBusy('bill')
    setNotice(null)
    try {
      await setVenueDashboardBill(venueId, planId, paise)
      await reload()
      setBillInput(null)
      setNotice({ tone: 'success', text: `Bill set to ${formatPaise(paise)} on the venue's behalf. Members now see what is left to pay.` })
    } catch (err) {
      setBillError(errorMessage(err, "Couldn't save the bill."))
    } finally {
      setBusy('')
    }
  }

  const settle = async () => {
    if (!window.confirm(`Mark this bill as settled for ${venue.name}? This cannot be undone and is recorded in the audit log.`)) return
    setBusy('settle')
    setNotice(null)
    try {
      await settleVenueDashboardBill(venueId, planId)
      await reload()
      setNotice({ tone: 'success', text: 'Bill settled on the venue\'s behalf. Recorded in the audit log.' })
    } catch (err) {
      if (conflictCode(err) === 'not_balanced') {
        const d = err.response?.data?.differencePaise ?? 0
        setNotice({ tone: 'warning', text: d > 0 ? `The group still owes ${formatPaise(d)}. It has to be paid from the app, or the bill corrected, before settling.` : `The group paid ${formatPaise(-d)} more than the bill. Check the bill amount.` })
        await reload()
      } else setNotice({ tone: 'error', text: errorMessage(err, "Couldn't settle the bill.") })
    } finally {
      setBusy('')
    }
  }

  return (
    <>
      <PageHeader title={plan.name} description={`${venue.name}, ${venue.area} · ${formatDateTime(plan.startsAt)} · by ${plan.poster.firstName ?? 'a member'}`}>
        <div className="flex items-center gap-2">
          <Badge tone={settlementTone(plan)} dot>{settlementText(plan)}</Badge>
          <Button variant="secondary" to={`/plans/${plan.id}`}>Full plan detail</Button>
        </div>
      </PageHeader>
      <Link to={`/venues/${venueId}/dashboard`} className="text-sm text-gray-500 hover:text-gray-900">← {venue.name} · dashboard</Link>

      {notice && <Alert tone={notice.tone} className="mt-4" onDismiss={() => setNotice(null)}>{notice.text}</Alert>}
      {!canAct && (
        <Alert tone="info" className="mt-4">You can see this dashboard as the venue does. Entering the bill and settling it is for administrative admins.</Alert>
      )}

      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        {/* Who is coming, and the scans */}
        <section className="rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Coming · {peopleText(plan.headcount)}</h2>
            <span className="text-xs text-gray-500">{scansText(plan.partiesScanned, plan.partiesTotal)}</span>
          </div>
          <ul className="mt-3 divide-y divide-gray-100">
            {plan.parties.map((p) => (
              <li key={p.passId} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-gray-900">{p.firstName ?? 'A member'}{p.kind === 'post' ? ' (posted it)' : ''}</span>
                  <span className="block text-xs text-gray-500">{p.people === 1 ? 'Alone' : `Party of ${p.people}`}</span>
                </span>
                <Badge tone={p.scannedAt ? 'green' : 'gray'} dot>{p.scannedAt ? `Scanned ${formatDateTime(p.scannedAt)}` : 'Not scanned'}</Badge>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm">
            {plan.discountPct > 0 ? (
              plan.discountUnlocked
                ? <span className="font-medium text-green-700">{plan.discountPct}% group discount unlocked: every pass is scanned.</span>
                : <span className="text-gray-600">{plan.discountPct}% group discount, locked until every pass is scanned at the venue.</span>
            ) : <span className="text-gray-600">No group discount for a group this size.</span>}
          </p>
          <p className="mt-2 text-xs text-gray-500">Passes are scanned by the venue with its own dashboard; they cannot be marked here.</p>
        </section>

        {/* The bill and the check */}
        <section className="rounded-xl border border-gray-200 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Bill</h2>
            {canAct && hasBill && !plan.settled && !editing && (
              <button type="button" onClick={() => setBillInput(paiseToRupeeInput(plan.billPaise))} className="text-xs font-medium text-brand hover:underline">Change</button>
            )}
          </div>
          {plan.settled || !canAct || (hasBill && !editing) ? (
            <p className="mt-2 text-2xl font-semibold text-gray-900">{hasBill ? formatPaise(plan.billPaise) : <span className="text-base font-normal text-gray-500">Not entered by the venue yet</span>}</p>
          ) : (
            <form onSubmit={saveBill} className="mt-3 space-y-3" noValidate>
              <label className="block text-sm text-gray-600" htmlFor="venue-bill">
                {hasBill ? 'New bill amount, in rupees' : 'Enter the bill for the venue. Members then see what is left to pay.'}
              </label>
              <div className="flex gap-2">
                <div className="flex flex-1">
                  <span className="inline-flex items-center rounded-l-lg border border-r-0 border-gray-300 bg-gray-50 px-3 text-sm text-gray-500">₹</span>
                  <input id="venue-bill" type="text" inputMode="decimal" value={billInput ?? ''} onChange={(e) => setBillInput(e.target.value)} disabled={busy === 'bill'} placeholder="0"
                    className="block w-full rounded-r-lg border border-gray-300 px-3 py-2 text-base text-gray-900 focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none sm:text-sm" />
                </div>
                <Button type="submit" loading={busy === 'bill'}>{hasBill ? 'Save' : 'Set bill'}</Button>
                {editing && hasBill && <Button type="button" variant="secondary" onClick={() => { setBillInput(null); setBillError('') }}>Cancel</Button>}
              </div>
              {billError && <p className="text-xs text-red-600">{billError}</p>}
            </form>
          )}

          <DetailList className="mt-4" items={[
            { label: 'Bill', value: hasBill ? formatPaise(plan.billPaise) : '—' },
            { label: 'Discount taken', value: `− ${formatPaise(plan.discountPaise)}` },
            { label: `Paid by the group (${plan.paymentCount})`, value: formatPaise(plan.paidPaise) },
            { label: plan.settled ? 'Settled' : 'Difference', strong: true,
              value: plan.settled ? formatDateTime(plan.billSettledAt) : hasBill ? (plan.differencePaise === 0 ? 'Balanced' : plan.differencePaise > 0 ? `${formatPaise(plan.differencePaise)} owed` : `${formatPaise(-plan.differencePaise)} over`) : '—' },
          ]} />

          {canAct && !plan.settled && hasBill && (
            <>
              <Button className="mt-4 w-full" onClick={settle} loading={busy === 'settle'} disabled={!canSettle(plan)}>Bill settled</Button>
              {!canSettle(plan) && <p className="mt-2 text-center text-xs text-gray-500">Unlocks when bill − discount equals what the group paid, as on the venue's dashboard.</p>}
            </>
          )}
        </section>
      </div>

      {/* Payments */}
      <section className="mt-5 rounded-xl border border-gray-200 p-5">
        <h2 className="text-sm font-semibold text-gray-900">Payments</h2>
        {plan.payments.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500">Nobody has paid yet. Members pay from the plan in the Cirkle app.</p>
        ) : (
          <ul className="mt-2 divide-y divide-gray-100">
            {plan.payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block font-medium text-gray-900">{p.firstName ?? 'A member'}</span>
                  <span className="block text-xs text-gray-500">{formatDateTime(p.paidAt)}{p.discountPaise > 0 ? ` · ${p.discountPct}% off ${formatPaise(p.grossPaise)}` : ''}</span>
                </span>
                <span className="font-semibold text-gray-900 tabular-nums">{formatPaise(p.chargedPaise)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-gray-500">Names, phones and Razorpay references are on the <Link to={`/plans/${plan.id}`} className="text-brand hover:underline">full plan detail</Link>.</p>
      </section>
    </>
  )
}
