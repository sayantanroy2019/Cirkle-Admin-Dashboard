import { useEffect, useMemo, useState } from 'react'
import { cancelDeparture, replaceDepartures, setDeparturePrices } from '../api/departures'
import { errorMessage } from '../lib/errors'
import { formatPaise, formatTime } from '../lib/format'
import {
  CANCEL_REASON_MAX,
  STATUS_LABELS,
  STATUS_TONES,
  buildDeparturesPayload,
  cancelledDates,
  departureStatus,
  departuresFormDirty,
  departuresToForm,
  describeDuration,
  formatDepartureDate,
  lockedDates,
  overrideCount,
  overrideRowsFor,
  overridesToPayload,
  validateDeparturesForm,
  validateOverrideRows,
} from '../lib/departures'
import DateMultiPicker from './DateMultiPicker'
import Field from './Field'
import Button from './Button'
import Alert from './Alert'
import Badge from './Badge'

/**
 * The departures of an open trip: one time of day and one duration for all
 * dates, and the dates themselves picked on a calendar. Saving replaces the
 * whole list. Underneath, each saved date can carry its own prices per
 * ticket category, or be cancelled with a reason.
 *
 * `saved` is the event's `{ departureTime, departureDurationMinutes,
 * departures }` as the admin detail returns it. After every change the
 * parent is told via `onChange(settings)`, so it can refresh the event —
 * its start and end are derived from the dates.
 */
export default function DeparturesCard({ eventId, saved, categories = [], onChange }) {
  const [form, setForm] = useState(() => departuresToForm(saved))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [flash, setFlash] = useState('')

  // The parent re-fetches after a save; pick up the authoritative values.
  // Keyed on the content, not the object — the parent builds `saved` on
  // every render, and resetting the form mid-edit would eat the admin's clicks.
  const savedKey = JSON.stringify(saved ?? null)
  useEffect(() => {
    setForm(departuresToForm(JSON.parse(savedKey) ?? {}))
  }, [savedKey])

  const departures = saved?.departures ?? []
  const locked = useMemo(() => lockedDates(departures), [departures])
  const cancelled = useMemo(() => cancelledDates(departures), [departures])
  const existingDates = useMemo(() => departures.map((d) => d.date), [departures])
  const dirty = departuresFormDirty(form, saved)

  const setField = (key) => (e) => {
    const { value } = e.target
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((errs) => ({ ...errs, [key === 'departureTime' ? 'departureTime' : 'duration']: '' }))
    setFlash('')
  }

  const toggleDate = (date) => {
    setForm((f) => ({
      ...f,
      dates: f.dates.includes(date) ? f.dates.filter((d) => d !== date) : [...f.dates, date].sort(),
    }))
    setErrors((errs) => ({ ...errs, dates: '' }))
    setFlash('')
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (saving) return
    const errs = validateDeparturesForm(form, { existingDates })
    setErrors(errs)
    setError('')
    if (Object.keys(errs).length > 0) return

    setSaving(true)
    try {
      const result = await replaceDepartures(eventId, buildDeparturesPayload(form))
      const bits = []
      if (result.added?.length) bits.push(`${result.added.length} added`)
      if (result.removed?.length) bits.push(`${result.removed.length} removed`)
      setFlash(`Departures saved${bits.length ? ` — ${bits.join(', ')}` : ''}.`)
      onChange(result)
    } catch (err) {
      const data = err?.response?.data
      if (data?.error === 'departure_has_tickets' && Array.isArray(data.dates)) {
        setError(
          `${data.message ?? "Some dates can't be removed."} Dates: ${data.dates.map(formatDepartureDate).join('; ')}. Cancel them below instead.`,
        )
      } else {
        setError(errorMessage(err, "Couldn't save the departures."))
      }
    } finally {
      setSaving(false)
    }
  }

  const sortedDates = [...form.dates].sort()
  const newDates = sortedDates.filter((d) => !existingDates.includes(d))

  return (
    <div className="space-y-6">
      {error && (
        <Alert tone="error" onDismiss={() => setError('')}>
          {error}
        </Alert>
      )}
      {flash && !dirty && (
        <Alert tone="success" onDismiss={() => setFlash('')}>
          {flash}
        </Alert>
      )}

      <form onSubmit={handleSave} className="space-y-5" noValidate>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            label="Leaves at"
            type="time"
            value={form.departureTime}
            onChange={setField('departureTime')}
            error={errors.departureTime}
            hint="The same time of day on every date."
            disabled={saving}
          />
          <div>
            <span className="block text-sm font-medium text-gray-700">Lasts</span>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {[
                ['days', 'Days'],
                ['hours', 'Hours'],
                ['minutes', 'Minutes'],
              ].map(([key, label]) => (
                <label key={key} className="block">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    inputMode="numeric"
                    value={form[key]}
                    onChange={setField(key)}
                    disabled={saving}
                    aria-label={label}
                    aria-invalid={errors.duration ? 'true' : undefined}
                    placeholder="0"
                    className={`block w-full rounded-lg border px-3 py-2.5 text-base text-gray-900 placeholder:text-gray-400 focus:ring-1 focus:outline-none disabled:bg-gray-50 sm:text-sm ${
                      errors.duration
                        ? 'border-red-400 focus:border-red-500 focus:ring-red-500'
                        : 'border-gray-300 focus:border-brand focus:ring-brand'
                    }`}
                  />
                  <span className="mt-1 block text-xs text-gray-500">{label}</span>
                </label>
              ))}
            </div>
            <p className={`mt-1.5 text-xs ${errors.duration ? 'text-red-600' : 'text-gray-500'}`}>
              {errors.duration || 'Each departure ends this long after it leaves.'}
            </p>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[auto_minmax(0,1fr)]">
          <DateMultiPicker
            value={form.dates}
            onToggle={toggleDate}
            locked={locked}
            cancelled={cancelled}
            disabled={saving}
          />

          <div>
            <p className="text-sm font-medium text-gray-700">
              {sortedDates.length === 0
                ? 'No dates picked'
                : `${sortedDates.length} ${sortedDates.length === 1 ? 'date' : 'dates'} picked`}
              {newDates.length > 0 && (
                <span className="ml-2 font-normal text-gray-500">({newDates.length} new, not saved yet)</span>
              )}
            </p>
            {errors.dates && <p className="mt-1.5 text-xs text-red-600">{errors.dates}</p>}
            {sortedDates.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-2">
                {sortedDates.map((date) => {
                  const isLocked = locked.has(date)
                  const isNew = !existingDates.includes(date)
                  return (
                    <li
                      key={date}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                        cancelled.has(date)
                          ? 'border-red-200 bg-red-50 text-red-700 line-through'
                          : isNew
                            ? 'border-brand bg-brand-light text-brand'
                            : 'border-gray-200 bg-white text-gray-700'
                      }`}
                    >
                      {formatDepartureDate(date)}
                      {!isLocked && (
                        <button
                          type="button"
                          onClick={() => toggleDate(date)}
                          disabled={saving}
                          aria-label={`Remove ${date}`}
                          className="rounded-full px-0.5 leading-none hover:text-gray-900"
                        >
                          ×
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>

        <Button type="submit" loading={saving} disabled={!dirty}>
          {saving ? 'Saving…' : 'Save departures'}
        </Button>
      </form>

      {departures.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-gray-900">Saved departures</h3>
          <p className="mt-1 text-sm text-gray-500">
            Each date sells at the ticket categories' own prices unless you set a price for that date. A
            date with tickets can't be removed above, but it can be cancelled here — its tickets stay, and
            refunds are handled by hand.
          </p>
          <ul className="mt-3 divide-y divide-gray-100 rounded-lg border border-gray-200">
            {departures.map((d) => (
              <DepartureRow
                key={d.id}
                eventId={eventId}
                departure={d}
                categories={categories}
                onChange={onChange}
              />
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function DepartureRow({ eventId, departure, categories, onChange }) {
  const [open, setOpen] = useState(null) // 'prices' | 'cancel' | null
  const status = departureStatus(departure)
  const overrides = overrideCount(departure, categories)
  const sold = departure.ticketsSold ?? 0
  const holds = departure.liveHolds ?? 0

  return (
    <li className="p-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-gray-900">
            {formatDepartureDate(departure.date)}
            <span className="ml-2 font-normal text-gray-500">
              {formatTime(departure.startsAt)} → {formatTime(departure.endsAt)}
              {endDateLabel(departure.endsAt) !== formatDepartureDate(departure.date) &&
                ` on ${endDateLabel(departure.endsAt)}`}
            </span>
          </p>
          <p className="mt-0.5 text-xs text-gray-500">
            {sold} {sold === 1 ? 'ticket' : 'tickets'} sold
            {holds > 0 && ` · ${holds} in checkout`}
            {overrides > 0 && ` · ${overrides} ${overrides === 1 ? 'price' : 'prices'} set for this date`}
            {status === 'cancelled' && departure.cancelReason && ` · ${departure.cancelReason}`}
          </p>
        </div>
        <Badge tone={STATUS_TONES[status]} dot>
          {STATUS_LABELS[status]}
        </Badge>
        {status !== 'cancelled' && (
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(open === 'prices' ? null : 'prices')}
              aria-expanded={open === 'prices'}
            >
              Prices
            </Button>
            {status === 'upcoming' && (
              <Button
                type="button"
                variant="caution"
                onClick={() => setOpen(open === 'cancel' ? null : 'cancel')}
                aria-expanded={open === 'cancel'}
              >
                Cancel date
              </Button>
            )}
          </div>
        )}
      </div>

      {open === 'prices' && (
        <PriceOverrides
          eventId={eventId}
          departure={departure}
          categories={categories}
          onDone={(updated) => {
            setOpen(null)
            onChange(updated)
          }}
          onClose={() => setOpen(null)}
        />
      )}
      {open === 'cancel' && (
        <CancelForm
          eventId={eventId}
          departure={departure}
          onDone={(updated) => {
            setOpen(null)
            onChange(updated)
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </li>
  )
}

/** The end's calendar day in the admin's zone, for "→ 18:00 on Sun, 12 Jan 2027". */
function endDateLabel(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const pad = (n) => String(n).padStart(2, '0')
  return formatDepartureDate(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`)
}

function PriceOverrides({ eventId, departure, categories, onDone, onClose }) {
  const [rows, setRows] = useState(() => overrideRowsFor(departure, categories))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  if (categories.length === 0) {
    return (
      <p className="mt-3 rounded-lg border border-dashed border-gray-300 bg-gray-50/50 px-4 py-4 text-sm text-gray-500">
        Add ticket categories first — prices for a date are set per category.
      </p>
    )
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const errs = validateOverrideRows(rows)
    setErrors(errs)
    setError('')
    if (Object.keys(errs).length > 0) return
    setSaving(true)
    try {
      const updated = await setDeparturePrices(eventId, departure.id, overridesToPayload(rows))
      onDone(updated)
    } catch (err) {
      setError(errorMessage(err, "Couldn't save the prices for this date."))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSave} className="mt-3 rounded-lg bg-gray-50 p-3" noValidate>
      {error && (
        <Alert tone="error" className="mb-3">
          {error}
        </Alert>
      )}
      <p className="text-xs text-gray-500">
        Prices for {formatDepartureDate(departure.date)} only. Leave a category blank to sell it at its
        usual price.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {rows.map((r) => (
          <Field
            key={r.eventTicketCategoryId}
            label={r.categoryName}
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            value={r.override}
            onChange={(e) =>
              setRows((prev) =>
                prev.map((x) => (x.eventTicketCategoryId === r.eventTicketCategoryId ? { ...x, override: e.target.value } : x)),
              )
            }
            error={errors[r.eventTicketCategoryId]}
            hint={`Usually ${formatPaise(r.basePaise)}`}
            placeholder={String(r.basePaise / 100)}
            disabled={saving}
          />
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <Button type="submit" loading={saving}>
          {saving ? 'Saving…' : 'Save prices'}
        </Button>
        <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
          Close
        </Button>
      </div>
    </form>
  )
}

function CancelForm({ eventId, departure, onDone, onClose }) {
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const sold = departure.ticketsSold ?? 0

  const handleCancel = async (e) => {
    e.preventDefault()
    if (reason.length > CANCEL_REASON_MAX) {
      setError(`Keep the reason under ${CANCEL_REASON_MAX} characters.`)
      return
    }
    setSaving(true)
    setError('')
    try {
      const updated = await cancelDeparture(eventId, departure.id, reason.trim())
      onDone(updated)
    } catch (err) {
      setError(errorMessage(err, "Couldn't cancel this date."))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleCancel} className="mt-3 rounded-lg border border-amber-200 bg-amber-50/50 p-3" noValidate>
      {error && (
        <Alert tone="error" className="mb-3">
          {error}
        </Alert>
      )}
      <p className="text-sm text-amber-800">
        Cancel the departure on {formatDepartureDate(departure.date)}? Nobody can buy for this date any
        more.{' '}
        {sold > 0
          ? `${sold} ${sold === 1 ? 'ticket has' : 'tickets have'} been sold — refund them by hand.`
          : 'No tickets have been sold for it.'}{' '}
        This can't be undone.
      </p>
      <Field
        className="mt-3"
        label="Reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={CANCEL_REASON_MAX}
        hint="Optional. Kept in the audit log."
        disabled={saving}
      />
      <div className="mt-3 flex gap-2">
        <Button type="submit" variant="danger" loading={saving}>
          {saving ? 'Cancelling…' : 'Cancel this date'}
        </Button>
        <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
          Keep it
        </Button>
      </div>
    </form>
  )
}
