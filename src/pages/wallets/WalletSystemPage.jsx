import { useEffect, useState } from 'react'
import { getWalletSettings, updateWalletSettings } from '../../api/walletSystems'
import useAsync from '../../hooks/useAsync'
import { useIsAdministrative } from '../../store/authStore'
import { errorMessage } from '../../lib/errors'
import { formatDateTime } from '../../lib/format'
import { WALLET_SYSTEMS, systemLabel } from '../../lib/walletSystems'
import PageHeader from '../../components/PageHeader'
import Field from '../../components/Field'
import Button from '../../components/Button'
import Alert from '../../components/Alert'
import Spinner from '../../components/Spinner'

/**
 * Wallet system (WALLETSHOPS.md §3, §6): the switch between the event wallet,
 * Walletshops and Wallet Cashback, and the two cashback settings — how many
 * days a grant lives (decision 9) and the largest share of a purchase
 * cashback may cover (decision 10). Both roles can read; only administrative
 * admins can change anything (the backend enforces manage_wallet_settings
 * and audits every change with from/to).
 */
export default function WalletSystemPage() {
  const { data, loading, error, reload } = useAsync(getWalletSettings)
  const canEdit = useIsAdministrative()
  const [form, setForm] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const [notice, setNotice] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (data) setForm({ walletSystem: data.walletSystem, expiryDays: String(data.cashbackExpiryDays), capPercent: String(data.cashbackCapPercent) })
  }, [data])

  const update = (patch) => { setForm((f) => ({ ...f, ...patch })); setFieldErrors({}); setNotice(null) }

  const save = async (e) => {
    e.preventDefault()
    const expiryDays = Number(form.expiryDays)
    const capPercent = Number(form.capPercent)
    const errors = {}
    if (!Number.isInteger(expiryDays) || expiryDays < 1 || expiryDays > 3650) errors.expiryDays = 'Enter a whole number of days from 1 to 3650.'
    if (!Number.isInteger(capPercent) || capPercent < 1 || capPercent > 100) errors.capPercent = 'Enter a whole number from 1 to 100.'
    if (Object.keys(errors).length) { setFieldErrors(errors); return }
    setSaving(true); setNotice(null)
    try {
      await updateWalletSettings({ walletSystem: form.walletSystem, cashbackExpiryDays: expiryDays, cashbackCapPercent: capPercent })
      const flipped = form.walletSystem !== data.walletSystem
      setNotice({ tone: 'success', text: flipped ? `Saved. Every user's Wallet tab is now ${systemLabel(form.walletSystem)}.` : 'Saved. New grants use the new expiry; the cap applies to the next payment.' })
      await reload()
    } catch (err) {
      setNotice({ tone: 'error', text: errorMessage(err, "Couldn't save the wallet settings.") })
    } finally { setSaving(false) }
  }

  if (loading && form === null) return <p className="flex items-center gap-2 py-16 text-sm text-gray-500"><Spinner />Loading wallet settings…</p>
  if (error) {
    return (
      <div className="rounded-xl border border-gray-200 px-6 py-14 text-center">
        <p className="text-sm text-gray-600">{errorMessage(error, "Couldn't load the wallet settings.")}</p>
        <div className="mt-4 flex justify-center gap-3"><Button variant="secondary" onClick={reload}>Try again</Button></div>
      </div>
    )
  }
  if (form === null) return null

  const flipping = form.walletSystem !== data.walletSystem

  return (
    <>
      <PageHeader title="Wallet system" description="Which wallet the consumer app runs, and the rules for cashback. One system is live at a time; flipping never deletes anything." />
      {notice && <Alert tone={notice.tone} className="mb-4" onDismiss={() => setNotice(null)}>{notice.text}</Alert>}
      {!canEdit && <Alert tone="warning" className="mb-4">Only administrative admins can change the wallet system or the cashback rules.</Alert>}

      <form onSubmit={save} className="max-w-2xl space-y-5" noValidate>
        <section className="rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-900">The switch</h2>
          <p className="mt-1 text-xs text-gray-500">Live now: <span className="font-medium text-gray-700">{systemLabel(data.walletSystem)}</span></p>
          <div role="radiogroup" aria-label="Wallet system" className="mt-4 space-y-3">
            {WALLET_SYSTEMS.map((s) => (
              <label key={s.id} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 ${form.walletSystem === s.id ? 'border-brand bg-brand-light/40' : 'border-gray-200'} ${!canEdit ? 'cursor-default' : ''}`}>
                <input
                  type="radio"
                  name="walletSystem"
                  value={s.id}
                  checked={form.walletSystem === s.id}
                  onChange={() => update({ walletSystem: s.id })}
                  disabled={!canEdit || saving}
                  className="mt-1"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-gray-900">{s.label}{s.id === data.walletSystem && <span className="ml-2 rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">live</span>}</span>
                  <span className="mt-0.5 block text-xs text-gray-500">{s.description}</span>
                </span>
              </label>
            ))}
          </div>
          {flipping && (
            <Alert tone="warning" className="mt-4">
              Saving flips every user's Wallet tab to {systemLabel(form.walletSystem)} at once. Adding money to a hidden system is refused; what people already hold stays on the books.
              {form.walletSystem === 'walletshops' && ' Walletshops has no Add money yet and must not hold users’ money in production until the route in WALLETSHOPS.md §8 is settled.'}
            </Alert>
          )}
        </section>

        <section className="rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-900">Cashback rules</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            <Field
              label="Cashback expires after (days)"
              inputMode="numeric"
              value={form.expiryDays}
              onChange={(e) => update({ expiryDays: e.target.value })}
              error={fieldErrors.expiryDays}
              disabled={!canEdit || saving}
              hint="Copied onto each grant when it is made, so a change affects future grants only."
            />
            <Field
              label="Cap per purchase (%)"
              inputMode="numeric"
              value={form.capPercent}
              onChange={(e) => update({ capPercent: e.target.value })}
              error={fieldErrors.capPercent}
              disabled={!canEdit || saving}
              hint="The largest share of a ticket or bill cashback may cover. 100 switches the cap off."
            />
          </div>
        </section>

        {canEdit && (
          <div className="flex items-center gap-3">
            <Button type="submit" loading={saving}>{saving ? 'Saving…' : 'Save'}</Button>
            {data.updatedAt && <span className="text-xs text-gray-500">Last changed {formatDateTime(data.updatedAt)}</span>}
          </div>
        )}
      </form>
    </>
  )
}
