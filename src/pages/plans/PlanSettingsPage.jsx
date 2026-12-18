import { useEffect, useState } from 'react'
import { getPlanSettings, updatePlanSettings } from '../../api/plans'
import useAsync from '../../hooks/useAsync'
import { useIsAdministrative } from '../../store/authStore'
import { errorMessage } from '../../lib/errors'
import { formatDateTime, formatPaise, paiseToRupeeInput, rupeeInputToPaise } from '../../lib/format'
import PageHeader from '../../components/PageHeader'
import Field from '../../components/Field'
import Button from '../../components/Button'
import Alert from '../../components/Alert'
import Spinner from '../../components/Spinner'

/**
 * Plan settings (PLANS.md §10.1, decision 13): the token — the one amount a
 * person pays to post a plan and, from slice 2, to join one. GST is added on
 * top at the app's rate (decision 29). Readable by both roles; only
 * administrative admins can change it (the backend enforces
 * manage_plan_settings and audits the old and new amount).
 */
const MIN_RUPEES = 1
const MAX_RUPEES = 100000

export default function PlanSettingsPage() {
  const { data, loading, error, reload } = useAsync(getPlanSettings)
  const canEdit = useIsAdministrative()
  const [token, setToken] = useState(null)
  const [fieldError, setFieldError] = useState('')
  const [notice, setNotice] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => { if (data) setToken(paiseToRupeeInput(data.tokenPaise)) }, [data])

  const paise = rupeeInputToPaise(token)
  const gstPaise = paise === null || !data ? null : Math.round(paise * data.gstPercentage / 100)

  const save = async (e) => {
    e.preventDefault()
    if (paise === null || paise < MIN_RUPEES * 100 || paise > MAX_RUPEES * 100 || paise % 1 !== 0) {
      setFieldError(`Enter a rupee amount from ₹${MIN_RUPEES} to ₹${MAX_RUPEES.toLocaleString('en-IN')}.`)
      return
    }
    setSaving(true); setNotice(null); setFieldError('')
    try {
      await updatePlanSettings({ tokenPaise: paise })
      setNotice({ tone: 'success', text: 'Token saved. The next plan posted is charged the new amount; plans already posted keep what they paid.' })
      await reload()
    } catch (err) {
      setNotice({ tone: 'error', text: errorMessage(err, "Couldn't save the token.") })
    } finally { setSaving(false) }
  }

  if (loading && token === null) return <p className="flex items-center gap-2 py-16 text-sm text-gray-500"><Spinner />Loading plan settings…</p>
  if (error) {
    return (
      <div className="rounded-xl border border-gray-200 px-6 py-14 text-center">
        <p className="text-sm text-gray-600">{errorMessage(error, "Couldn't load the plan settings.")}</p>
        <div className="mt-4 flex justify-center gap-3"><Button variant="secondary" onClick={reload}>Try again</Button></div>
      </div>
    )
  }
  if (token === null) return null

  return (
    <>
      <PageHeader title="Plan settings" description="The token: what one person pays to post a plan at a partner venue, and later to join one." />
      {notice && <Alert tone={notice.tone} className="mb-4" onDismiss={() => setNotice(null)}>{notice.text}</Alert>}
      {!canEdit && <Alert tone="warning" className="mb-4">Only administrative admins can change the token.</Alert>}

      <form onSubmit={save} className="max-w-lg space-y-5" noValidate>
        <section className="rounded-xl border border-gray-200 p-5">
          <h2 className="text-sm font-semibold text-gray-900">Token</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            <Field
              label="Token per person (₹)"
              inputMode="decimal"
              value={token}
              onChange={(e) => { setToken(e.target.value); setFieldError(''); setNotice(null) }}
              error={fieldError}
              disabled={!canEdit || saving}
              hint="Charged once per person in the party. A poster going with two friends pays three tokens."
            />
            <div className="text-sm text-gray-600 sm:pt-7">
              {paise !== null && gstPaise !== null ? (
                <>
                  <p>Each person pays <span className="font-semibold text-gray-900">{formatPaise(paise + gstPaise)}</span></p>
                  <p className="mt-1 text-xs text-gray-500">{formatPaise(paise)} + {formatPaise(gstPaise)} GST at {data.gstPercentage}%. The GST rate is the app-wide setting.</p>
                </>
              ) : <p className="text-xs text-gray-500">Enter an amount to see what a person pays with GST.</p>}
            </div>
          </div>
        </section>

        {canEdit && (
          <div className="flex items-center gap-3">
            <Button type="submit" loading={saving}>{saving ? 'Saving…' : 'Save token'}</Button>
            <span className="text-xs text-gray-500">Last changed {formatDateTime(data.updatedAt)}</span>
          </div>
        )}
      </form>
    </>
  )
}
