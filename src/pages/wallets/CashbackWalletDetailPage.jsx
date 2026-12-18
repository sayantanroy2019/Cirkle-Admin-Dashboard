import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getWallet, grantCashback, reverseCashbackGrant } from '../../api/walletSystems'
import useAsync from '../../hooks/useAsync'
import { useIsAdministrative } from '../../store/authStore'
import { errorMessage } from '../../lib/errors'
import { formatDate, formatDateTime, formatPaise, fullName, rupeeInputToPaise } from '../../lib/format'
import { grantStatus, daysUntil, defaultExpiryDate, dateInputToIso } from '../../lib/walletSystems'
import PageHeader from '../../components/PageHeader'
import Field from '../../components/Field'
import Button from '../../components/Button'
import Alert from '../../components/Alert'
import Spinner from '../../components/Spinner'

/**
 * One user's cashback wallet (WALLETSHOPS.md §6): what they can spend and
 * when it expires, every grant with its status, the ledger, and the two
 * administrative actions — Grant cashback (the first grant creates the
 * wallet) and Reverse a grant. Both are audited on the backend.
 */
const Status = ({ status }) => {
  const s = grantStatus(status)
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${s.className}`}>{s.label}</span>
}

function GrantForm({ expiryDays, onGranted, onError }) {
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [expiry, setExpiry] = useState(() => defaultExpiryDate(expiryDays))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    const paise = rupeeInputToPaise(amount)
    const next = {}
    if (paise === null || paise < 100 || paise > 10_000_000) next.amount = 'Enter a rupee amount from ₹1 to ₹1,00,000.'
    if (!reason.trim()) next.reason = 'Say why. The user sees this line in their history.'
    const expiresAt = dateInputToIso(expiry)
    if (!expiresAt || new Date(expiresAt) <= new Date()) next.expiry = 'Pick a date in the future.'
    if (Object.keys(next).length) { setErrors(next); return }
    setSaving(true); setErrors({})
    try {
      const result = await onGranted({ amountPaise: paise, reason: reason.trim(), expiresAt })
      if (result) { setAmount(''); setReason(''); setExpiry(defaultExpiryDate(expiryDays)) }
    } catch (err) {
      onError(err)
    } finally { setSaving(false) }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-[1fr_2fr_1fr_auto] sm:items-end">
      <Field label="Amount (₹)" inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setErrors({}) }} error={errors.amount} disabled={saving} />
      <Field label="Reason" value={reason} onChange={(e) => { setReason(e.target.value); setErrors({}) }} error={errors.reason} disabled={saving} maxLength={200} placeholder="Welcome cashback" />
      <Field label="Expires on" type="date" value={expiry} onChange={(e) => { setExpiry(e.target.value); setErrors({}) }} error={errors.expiry} disabled={saving} hint={`Default: ${expiryDays} days from today.`} />
      <Button type="submit" loading={saving} className="sm:mb-[1.625rem]">{saving ? 'Granting…' : 'Grant cashback'}</Button>
    </form>
  )
}

export default function CashbackWalletDetailPage() {
  const { userId } = useParams()
  const canAct = useIsAdministrative()
  const load = useCallback(() => getWallet(userId), [userId])
  const { data, loading, error, reload } = useAsync(load)
  const [notice, setNotice] = useState(null)
  const [reversing, setReversing] = useState(null)

  useEffect(() => { setNotice(null) }, [userId])

  const grant = async (payload) => {
    setNotice(null)
    const result = await grantCashback(userId, payload)
    setNotice({ tone: 'success', text: `Granted ${formatPaise(payload.amountPaise)}. It expires on ${formatDate(result.grant.expiresAt)}.` })
    await reload()
    return result
  }

  const reverse = async (g) => {
    const reason = window.prompt(`Reverse this grant? ${formatPaise(g.remainingPaise)} of ${formatPaise(g.amountPaise)} is left and will be taken back. Why? (audited)`)
    if (reason === null) return
    if (!reason.trim()) { setNotice({ tone: 'error', text: 'A reason is required.' }); return }
    setReversing(g.id); setNotice(null)
    try {
      await reverseCashbackGrant(g.id, reason.trim())
      setNotice({ tone: 'success', text: `Reversed. ${formatPaise(g.remainingPaise)} taken back.` })
      await reload()
    } catch (err) {
      setNotice({ tone: 'error', text: errorMessage(err, "Couldn't reverse the grant.") })
    } finally { setReversing(null) }
  }

  if (loading && !data) return <p className="flex items-center gap-2 py-16 text-sm text-gray-500"><Spinner />Loading the wallet…</p>
  if (error) {
    return (
      <div className="rounded-xl border border-gray-200 px-6 py-14 text-center">
        <p className="text-sm text-gray-600">{error?.response?.status === 404 ? 'No such user.' : errorMessage(error, "Couldn't load the wallet.")}</p>
        <div className="mt-4 flex justify-center gap-3">
          <Button variant="secondary" onClick={reload}>Try again</Button>
          <Button variant="secondary" to="/wallets">Back to wallets</Button>
        </div>
      </div>
    )
  }
  if (!data) return null

  const { user, wallet, grants, entries, settings } = data

  return (
    <>
      <PageHeader title={fullName(user.firstName, user.lastName)} description={user.phone ?? undefined}>
        <Button variant="secondary" to={`/users/${user.id}`}>User</Button>
        <Button variant="secondary" to="/wallets">Back to wallets</Button>
      </PageHeader>
      {notice && <Alert tone={notice.tone} className="mb-4" onDismiss={() => setNotice(null)}>{notice.text}</Alert>}

      <div className="grid gap-4 sm:grid-cols-3">
        <section className="rounded-xl border border-gray-200 p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Cashback to spend</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-gray-900">{formatPaise(wallet?.cashbackPaise ?? 0)}</p>
          <p className="mt-1 text-xs text-gray-500">{wallet ? `Wallet since ${formatDate(wallet.createdAt)}` : 'No wallet yet. The first grant creates it.'}</p>
        </section>
        <section className="rounded-xl border border-gray-200 p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Next expiry</p>
          {wallet?.nextExpiry ? (
            <>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-gray-900">{formatPaise(wallet.nextExpiry.amountPaise)}</p>
              <p className="mt-1 text-xs text-gray-500">on {formatDate(wallet.nextExpiry.at)} · in {daysUntil(wallet.nextExpiry.at)} days</p>
            </>
          ) : (
            <p className="mt-2 text-2xl font-semibold text-gray-400">—</p>
          )}
        </section>
        <section className="rounded-xl border border-gray-200 p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Money (Walletshops)</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-gray-900">{formatPaise(wallet?.moneyPaise ?? 0)}</p>
          <p className="mt-1 text-xs text-gray-500">Loaded money. Nothing can be added until the route in §8 is settled.</p>
        </section>
      </div>

      {canAct ? (
        <section className="mt-6 rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-900">Grant cashback</h2>
          <p className="mt-1 text-xs text-gray-500">Cirkle's promise to this user, from Cirkle's pocket. Spendable on tickets and bills, never on plan tokens; never withdrawable. Audited.</p>
          <div className="mt-4">
            <GrantForm expiryDays={settings.expiryDays} onGranted={grant} onError={(err) => setNotice({ tone: 'error', text: errorMessage(err, "Couldn't grant the cashback.") })} />
          </div>
        </section>
      ) : (
        <Alert tone="info" className="mt-6">Only administrative admins can grant or reverse cashback.</Alert>
      )}

      <section className="mt-6 rounded-xl border border-gray-200">
        <h2 className="border-b border-gray-200 px-5 py-3 text-sm font-semibold text-gray-900">Grants</h2>
        {grants.length === 0 ? (
          <p className="px-5 py-4 text-sm text-gray-500">No cashback has been granted to this user.</p>
        ) : (
          <table className="min-w-full text-sm">
            <thead className="text-left text-xs font-medium uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-5 py-2">Granted</th>
                <th className="px-5 py-2">Reason</th>
                <th className="px-5 py-2 text-right">Amount</th>
                <th className="px-5 py-2 text-right">Left</th>
                <th className="px-5 py-2">Expires</th>
                <th className="px-5 py-2">Status</th>
                {canAct && <th className="px-5 py-2" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {grants.map((g) => (
                <tr key={g.id}>
                  <td className="px-5 py-2 text-gray-600">{formatDateTime(g.createdAt)}<span className="block text-xs text-gray-400">{g.rule === 'admin' ? 'by an admin' : g.rule}</span></td>
                  <td className="px-5 py-2 text-gray-900">{g.reason ?? '—'}{g.reversalReason && <span className="block text-xs text-red-600">Reversed: {g.reversalReason}</span>}</td>
                  <td className="px-5 py-2 text-right tabular-nums text-gray-900">{formatPaise(g.amountPaise)}</td>
                  <td className="px-5 py-2 text-right tabular-nums text-gray-900">{formatPaise(g.remainingPaise)}</td>
                  <td className="px-5 py-2 text-gray-600">{formatDate(g.expiresAt)}</td>
                  <td className="px-5 py-2"><Status status={g.status} /></td>
                  {canAct && (
                    <td className="px-5 py-2 text-right">
                      {g.status === 'live' && <Button variant="secondary" onClick={() => reverse(g)} loading={reversing === g.id}>Reverse</Button>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="mt-6 rounded-xl border border-gray-200">
        <h2 className="border-b border-gray-200 px-5 py-3 text-sm font-semibold text-gray-900">Ledger <span className="font-normal text-gray-500">· cashback, newest first</span></h2>
        {entries.length === 0 ? (
          <p className="px-5 py-4 text-sm text-gray-500">Nothing yet.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {entries.map((e) => (
              <li key={e.id} className="flex items-start justify-between gap-4 px-5 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="block font-medium text-gray-900">{e.title}{e.note && <span className="font-normal text-gray-500"> — {e.note}</span>}</span>
                  <span className="block text-xs text-gray-500">{formatDateTime(e.at)}{e.expiresAt ? ` · expires ${formatDate(e.expiresAt)}` : ''}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className={`block tabular-nums ${e.amountPaise > 0 ? 'text-green-700' : 'text-gray-900'}`}>{e.amountPaise > 0 ? '+' : '−'}{formatPaise(Math.abs(e.amountPaise))}</span>
                  <span className="block text-xs tabular-nums text-gray-500">after {formatPaise(e.balanceAfterPaise)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
