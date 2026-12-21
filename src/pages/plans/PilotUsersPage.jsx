import { useMemo, useState } from 'react'
import { getPilot, updatePilotMode, previewPilotPhones, addPilotUsers, removePilotUser } from '../../api/plans'
import useAsync from '../../hooks/useAsync'
import { useIsAdministrative } from '../../store/authStore'
import { errorMessage } from '../../lib/errors'
import { formatDateTime } from '../../lib/format'
import { splitPhoneInput, PILOT_MODES, sourceLabel, previewSummary, PREVIEW_STATUS } from '../../lib/pilotUsers'
import PageHeader from '../../components/PageHeader'
import Tabs from '../../components/Tabs'
import DataTable from '../../components/DataTable'
import Textarea from '../../components/Textarea'
import Field from '../../components/Field'
import Button from '../../components/Button'
import Badge from '../../components/Badge'
import Alert from '../../components/Alert'
import Spinner from '../../components/Spinner'
import { Phone } from '../../components/Contact'

/**
 * Pilot users (PLANS.md §15, decision 57): while the founder pilots posting
 * with 50–100 people, only the phones on this list may post a plan. The
 * Attempted users tab is everyone who tapped Post a plan without being on
 * it; each can be added from the row. The switch at the top ends the pilot
 * without a deploy. Readable by both roles (phones masked for BD); every
 * change is administrative-only and audited on the backend. No message goes
 * out when someone is added — the team contacts people themselves.
 */
function CopyPhone({ value }) {
  const [copied, setCopied] = useState(false)
  if (!value || value.includes('*')) return <Phone value={value} />
  const copy = async (e) => {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* the number is on screen; nothing else to do */ }
  }
  return (
    <span className="inline-flex items-center gap-2">
      <Phone value={value} />
      <button type="button" onClick={copy} className="text-xs font-medium text-brand hover:underline" aria-label={`Copy ${value}`}>
        {copied ? 'Copied' : 'Copy'}
      </button>
    </span>
  )
}

export default function PilotUsersPage() {
  const { data, loading, error, reload } = useAsync(getPilot)
  const canEdit = useIsAdministrative()
  const [tab, setTab] = useState('users')
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const [preview, setPreview] = useState(null)
  const [q, setQ] = useState('')

  const run = async (fn, successText) => {
    setBusy(true); setNotice(null)
    try {
      await fn()
      if (successText) setNotice({ tone: 'success', text: successText })
      await reload()
    } catch (err) {
      setNotice({ tone: 'error', text: errorMessage(err, "Couldn't save that.") })
    } finally { setBusy(false) }
  }

  const setMode = (mode) => {
    if (mode === data.mode) return
    if (mode === 'everyone' && !window.confirm('Open posting to everyone? The pilot list stays, but is no longer consulted.')) return
    run(() => updatePilotMode(mode), mode === 'everyone' ? 'Posting is open to everyone. The list is kept.' : 'Posting is back to the pilot list.')
  }

  const check = async () => {
    const phones = splitPhoneInput(text)
    if (phones.length === 0) { setPreview(null); return }
    setBusy(true); setNotice(null)
    try { setPreview(await previewPilotPhones(phones)) }
    catch (err) { setNotice({ tone: 'error', text: errorMessage(err, "Couldn't check those numbers.") }) }
    finally { setBusy(false) }
  }

  const save = () => {
    const phones = preview.filter((r) => r.status === 'new').map((r) => r.phone)
    run(async () => {
      await addPilotUsers({ phones, note: note.trim() || undefined })
      setText(''); setNote(''); setPreview(null)
    }, `${phones.length} ${phones.length === 1 ? 'number' : 'numbers'} added to the pilot. No message was sent — tell them yourselves.`)
  }

  const addFromWaitlist = (row) => run(
    () => addPilotUsers({ userIds: [row.userId] }),
    `${row.firstName ?? 'That person'} can post plans now. No message was sent — tell them yourselves.`,
  )

  const remove = (row) => {
    if (!window.confirm(`Remove ${row.phone} from the pilot? They will not be able to post a plan.`)) return
    run(() => removePilotUser(row.id), 'Removed from the pilot.')
  }

  const needle = q.trim().toLowerCase()
  const matches = (...fields) => !needle || fields.some((f) => String(f ?? '').toLowerCase().includes(needle))
  const users = useMemo(() => (data?.users ?? []).filter((u) => matches(u.phone, u.user?.firstName, u.user?.city, u.note)), [data, needle]) // eslint-disable-line react-hooks/exhaustive-deps
  const attempted = useMemo(() => (data?.attempted ?? []).filter((a) => matches(a.phone, a.firstName, a.city)), [data, needle]) // eslint-disable-line react-hooks/exhaustive-deps
  const waiting = (data?.attempted ?? []).filter((a) => a.status === 'waitlisted').length

  if (loading && !data) return <p className="flex items-center gap-2 py-16 text-sm text-gray-500"><Spinner />Loading the pilot…</p>
  if (error && !data) {
    return (
      <div className="rounded-xl border border-gray-200 px-6 py-14 text-center">
        <p className="text-sm text-gray-600">{errorMessage(error, "Couldn't load the pilot.")}</p>
        <div className="mt-4 flex justify-center gap-3"><Button variant="secondary" onClick={reload}>Try again</Button></div>
      </div>
    )
  }
  if (!data) return null

  const summary = preview ? previewSummary(preview) : null

  const userColumns = [
    { key: 'phone', header: 'Phone', render: (u) => <CopyPhone value={u.phone} /> },
    { key: 'name', header: 'Name', className: 'font-medium text-gray-900', render: (u) => u.user ? (u.user.firstName ?? <span className="text-gray-400">No name yet</span>) : <Badge tone="gray">Not signed up yet</Badge> },
    { key: 'city', header: 'City', render: (u) => u.user?.city ?? <span className="text-gray-400">—</span> },
    { key: 'note', header: 'Note', render: (u) => u.note ?? <span className="text-gray-400">—</span> },
    { key: 'plans', header: 'Plans posted', className: 'tabular-nums', render: (u) => u.plansPosted },
    { key: 'source', header: 'How', render: (u) => <Badge tone={u.source === 'waitlist' ? 'blue' : 'gray'}>{sourceLabel(u.source)}</Badge> },
    { key: 'added', header: 'Added', render: (u) => <span>{formatDateTime(u.addedAt)}{u.addedBy && <span className="block text-xs text-gray-500">by {u.addedBy}</span>}</span> },
    ...(canEdit ? [{ key: 'remove', header: '', render: (u) => <Button variant="caution" onClick={() => remove(u)} disabled={busy}>Remove</Button> }] : []),
  ]

  const attemptedColumns = [
    { key: 'name', header: 'Name', className: 'font-medium text-gray-900', render: (a) => a.firstName ?? <span className="text-gray-400">No name yet</span> },
    { key: 'phone', header: 'Phone', render: (a) => <CopyPhone value={a.phone} /> },
    { key: 'city', header: 'City', render: (a) => a.city ?? <span className="text-gray-400">—</span> },
    { key: 'first', header: 'First tried', render: (a) => formatDateTime(a.firstAttemptAt) },
    { key: 'last', header: 'Last tried', render: (a) => formatDateTime(a.lastAttemptAt) },
    { key: 'attempts', header: 'Tries', className: 'tabular-nums', render: (a) => a.attempts },
    { key: 'status', header: 'Status', render: (a) => <Badge tone={a.status === 'added' ? 'green' : 'amber'} dot>{a.status === 'added' ? 'Added to pilot' : 'Waitlisted'}</Badge> },
    ...(canEdit ? [{ key: 'add', header: '', render: (a) => a.status === 'waitlisted' ? <Button onClick={() => addFromWaitlist(a)} disabled={busy}>Add to pilot</Button> : null }] : []),
  ]

  return (
    <>
      <PageHeader title="Pilot users" description="Who may post a plan while posting is in pilot. Everyone else who taps Post a plan is told they are on the waitlist and shows up under Attempted users." />
      {notice && <Alert tone={notice.tone} className="mb-4" onDismiss={() => setNotice(null)}>{notice.text}</Alert>}
      {!canEdit && <Alert tone="warning" className="mb-4">Only administrative admins can change the list or the switch.</Alert>}

      <section className="mb-6 rounded-xl border border-gray-200 p-5">
        <h2 className="text-sm font-semibold text-gray-900">Who can post</h2>
        <div role="radiogroup" aria-label="Who can post a plan" className="mt-4 grid gap-3 sm:grid-cols-2">
          {PILOT_MODES.map((m) => (
            <label key={m.id} className={`flex cursor-pointer gap-3 rounded-lg border p-4 ${data.mode === m.id ? 'border-brand bg-brand-light/40' : 'border-gray-200 hover:bg-gray-50'} ${!canEdit || busy ? 'cursor-not-allowed opacity-70' : ''}`}>
              <input type="radio" name="plan-posting" value={m.id} checked={data.mode === m.id} disabled={!canEdit || busy} onChange={() => setMode(m.id)} className="mt-1 accent-brand" />
              <span>
                <span className="block text-sm font-medium text-gray-900">{m.label}</span>
                <span className="mt-1 block text-xs text-gray-600">{m.text}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="mt-3 text-xs text-gray-500">Last changed {formatDateTime(data.updatedAt)}. The switch is audited.</p>
      </section>

      <Tabs
        tabs={[{ id: 'users', label: 'Pilot users', count: data.users.length }, { id: 'attempted', label: 'Attempted users', count: waiting }]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'users' && (
        <div className="mt-5 space-y-6">
          {canEdit && (
            <section className="rounded-xl border border-gray-200 p-5">
              <h2 className="text-sm font-semibold text-gray-900">Add numbers</h2>
              <p className="mt-1 text-xs text-gray-500">One per line, or separated by commas. Bare 10-digit numbers are taken as Indian (+91). A number can be added before the person has signed up.</p>
              <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_280px]">
                <Textarea
                  label="Phone numbers"
                  rows={6}
                  value={text}
                  onChange={(e) => { setText(e.target.value); setPreview(null) }}
                  placeholder={'98765 43210\n+91 91234 56789'}
                  disabled={busy}
                />
                <Field label="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. College batch, round 1" disabled={busy} hint="Saved on every number in this batch." />
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button variant="secondary" onClick={check} loading={busy && !preview} disabled={busy || splitPhoneInput(text).length === 0}>Check numbers</Button>
                {summary && (
                  <>
                    <span className="text-sm text-gray-600">{summary.text}</span>
                    <Button onClick={save} disabled={busy || !summary.canSave}>Add {summary.counts.new} {summary.counts.new === 1 ? 'number' : 'numbers'}</Button>
                  </>
                )}
              </div>
              {summary && summary.counts.invalid > 0 && <p className="mt-2 text-xs text-red-600">Fix or remove the lines that could not be read, then check again.</p>}
              {preview && (
                <ul className="mt-4 divide-y divide-gray-100 rounded-lg border border-gray-200 text-sm" aria-label="What will happen">
                  {preview.map((r, i) => (
                    <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2">
                      <span className="w-40 truncate text-gray-500" title={r.input}>{r.input}</span>
                      <span className="w-36 tabular-nums text-gray-900">{r.phone ?? '—'}</span>
                      <Badge tone={PREVIEW_STATUS[r.status]?.tone ?? 'gray'}>{PREVIEW_STATUS[r.status]?.label ?? r.status}</Badge>
                      {r.user && <span className="text-gray-600">{r.user.firstName ?? 'No name yet'}{r.user.city ? ` · ${r.user.city}` : ''}</span>}
                      {r.phone && !r.user && r.status === 'new' && <span className="text-xs text-gray-400">Not signed up yet</span>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <div className="max-w-sm">
            <Field label="Find" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Phone, name, city or note" />
          </div>
          <DataTable
            columns={userColumns}
            rows={users}
            loading={loading && !data}
            emptyTitle={needle ? 'No match.' : 'Nobody is on the pilot yet.'}
            emptyHint={needle ? undefined : canEdit ? 'Add the first numbers above.' : undefined}
          />
        </div>
      )}

      {tab === 'attempted' && (
        <div className="mt-5 space-y-6">
          <div className="max-w-sm">
            <Field label="Find" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Phone, name or city" />
          </div>
          <DataTable
            columns={attemptedColumns}
            rows={attempted}
            loading={loading && !data}
            emptyTitle={needle ? 'No match.' : 'Nobody has tried to post yet.'}
            emptyHint={needle ? undefined : 'People who tap Post a plan without being on the pilot list show up here, latest first.'}
          />
        </div>
      )}
    </>
  )
}
