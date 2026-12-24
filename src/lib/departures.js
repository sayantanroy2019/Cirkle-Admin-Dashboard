import { paiseToRupeeInput, rupeeInputToPaise } from './format'

/**
 * Pure helpers for a trip's departures — the dates it leaves on.
 *
 * Mirrors the backend's rules (src/utils/departures.js there):
 *   only an OPEN trip may have departures; at most 100; the time of day and
 *   the duration are set once for all dates; a new date may not be in the
 *   past; a date with tickets or a live checkout cannot be removed, only
 *   cancelled. Dates are plain 'YYYY-MM-DD' strings throughout — the backend
 *   anchors them to IST, so nothing here goes through a Date's time zone.
 */

export const DEPARTURE_CATEGORY = 'trip'
export const MAX_DEPARTURES = 100
export const MAX_DURATION_MINUTES = 60 * 24 * 60 // sixty days
export const CANCEL_REASON_MAX = 240

const pad = (n) => String(n).padStart(2, '0')

/** Open-to-all trips only — the founder's decision 1. */
export const departuresAllowedFor = (event) =>
  Boolean(event) && event.categoryId === DEPARTURE_CATEGORY && event.eventType === 'open'

/** Any departure rows at all, cancelled ones included — they still pin the event's dates. */
export const hasDepartures = (event) => (event?.departures?.length ?? 0) > 0

export const isIsoDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const probe = new Date(Date.UTC(y, m - 1, d))
  return probe.getUTCFullYear() === y && probe.getUTCMonth() === m - 1 && probe.getUTCDate() === d
}

export const isTimeOfDay = (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value ?? ''))

/** Today as 'YYYY-MM-DD' in the admin's own zone — the portal is used from India. */
export const todayLocal = (now = new Date()) =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`

export const sortUniqueDates = (dates) => [...new Set(dates)].sort()

/* ── Duration ───────────────────────────────────────────────────────────
   Stored as minutes; edited as days / hours / minutes so a two-day trek
   and a six-hour day trip both read naturally.                         */

export const minutesToDuration = (minutes) => {
  if (!Number.isInteger(minutes) || minutes <= 0) return { days: '', hours: '', minutes: '' }
  const days = Math.floor(minutes / (24 * 60))
  const hours = Math.floor((minutes % (24 * 60)) / 60)
  const mins = minutes % 60
  return { days: String(days), hours: String(hours), minutes: String(mins) }
}

/** Blank parts count as 0. Returns NaN when a part is not a whole number ≥ 0. */
export const durationToMinutes = ({ days, hours, minutes }) => {
  const part = (v) => {
    const s = String(v ?? '').trim()
    if (!s) return 0
    const n = Number(s)
    return Number.isInteger(n) && n >= 0 ? n : NaN
  }
  const d = part(days)
  const h = part(hours)
  const m = part(minutes)
  if ([d, h, m].some(Number.isNaN)) return NaN
  return d * 24 * 60 + h * 60 + m
}

export const describeDuration = (minutes) => {
  if (!Number.isInteger(minutes) || minutes <= 0) return '—'
  const { days, hours, minutes: mins } = minutesToDuration(minutes)
  const parts = []
  if (Number(days) > 0) parts.push(`${days} ${Number(days) === 1 ? 'day' : 'days'}`)
  if (Number(hours) > 0) parts.push(`${hours} ${Number(hours) === 1 ? 'hr' : 'hrs'}`)
  if (Number(mins) > 0) parts.push(`${mins} min`)
  return parts.join(' ')
}

/* ── The form ───────────────────────────────────────────────────────── */

/** The API's settings + departures → form strings. */
export const departuresToForm = ({ departureTime, departureDurationMinutes, departures } = {}) => ({
  departureTime: departureTime ?? '',
  ...minutesToDuration(departureDurationMinutes ?? null),
  dates: sortUniqueDates((departures ?? []).map((d) => d.date)),
})

export const validateDeparturesForm = (form, { today = todayLocal(), existingDates = [] } = {}) => {
  const errors = {}
  if (!isTimeOfDay(form.departureTime)) {
    errors.departureTime = 'Choose the time of day the trip leaves.'
  }
  const minutes = durationToMinutes(form)
  if (Number.isNaN(minutes)) {
    errors.duration = 'Days, hours and minutes must be whole numbers.'
  } else if (minutes < 1) {
    errors.duration = 'Enter how long the trip lasts.'
  } else if (minutes > MAX_DURATION_MINUTES) {
    errors.duration = 'A trip can last at most sixty days.'
  }
  const dates = sortUniqueDates(form.dates ?? [])
  if (dates.length === 0) {
    errors.dates = 'Pick at least one departure date.'
  } else if (dates.length > MAX_DEPARTURES) {
    errors.dates = `A trip can have at most ${MAX_DEPARTURES} departures.`
  } else if (dates.some((d) => !isIsoDate(d))) {
    errors.dates = 'One of the dates is not valid.'
  } else {
    const existing = new Set(existingDates)
    const pastNew = dates.filter((d) => !existing.has(d) && d < today)
    if (pastNew.length > 0) {
      errors.dates = `${pastNew.length === 1 ? 'A new date is' : 'New dates are'} in the past: ${pastNew.join(', ')}.`
    }
  }
  return errors
}

export const buildDeparturesPayload = (form) => ({
  departureTime: form.departureTime,
  durationMinutes: durationToMinutes(form),
  dates: sortUniqueDates(form.dates ?? []),
})

/**
 * Has the admin changed anything the backend would act on? Compares the
 * sorted date set and the settings, so reordering clicks is not a change.
 */
export const departuresFormDirty = (form, saved) => {
  const a = buildDeparturesPayload(form)
  const b = buildDeparturesPayload(departuresToForm(saved))
  return (
    a.departureTime !== b.departureTime ||
    a.durationMinutes !== b.durationMinutes ||
    a.dates.join(',') !== b.dates.join(',')
  )
}

/* ── Saved departures ───────────────────────────────────────────────── */

/**
 * Dates that cannot be removed: they have sold tickets or a live checkout.
 * Map of date → a short reason, for the picker's tooltip.
 */
export const lockedDates = (departures = []) => {
  const locked = new Map()
  for (const d of departures) {
    const sold = d.ticketsSold ?? 0
    const holds = d.liveHolds ?? 0
    if (sold > 0 || holds > 0) {
      const bits = []
      if (sold > 0) bits.push(`${sold} ${sold === 1 ? 'ticket' : 'tickets'} sold`)
      if (holds > 0) bits.push(`${holds} in checkout`)
      locked.set(d.date, bits.join(', '))
    }
  }
  return locked
}

export const cancelledDates = (departures = []) =>
  new Set(departures.filter((d) => d.cancelledAt).map((d) => d.date))

/** 'cancelled' | 'past' | 'upcoming' for one saved departure. */
export const departureStatus = (departure, now = Date.now()) => {
  if (departure.cancelledAt) return 'cancelled'
  const end = new Date(departure.endsAt ?? departure.startsAt).getTime()
  if (!Number.isNaN(end) && end <= now) return 'past'
  return 'upcoming'
}

export const STATUS_LABELS = { upcoming: 'Upcoming', past: 'Past', cancelled: 'Cancelled' }
export const STATUS_TONES = { upcoming: 'green', past: 'gray', cancelled: 'red' }

// Two formatters, because en-IN's combined form reads "Sun, 10 Jan, 2027".
const WEEKDAY_FMT = new Intl.DateTimeFormat('en-IN', { weekday: 'short' })
const DATE_FMT = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

/** 'YYYY-MM-DD' → "Sun, 10 Jan 2027", without any time-zone drift. */
export const formatDepartureDate = (date) => {
  if (!isIsoDate(date)) return '—'
  const [y, m, d] = date.split('-').map(Number)
  const at = new Date(y, m - 1, d, 12)
  return `${WEEKDAY_FMT.format(at)}, ${DATE_FMT.format(at)}`
}

/** One line for the event header: "3 departures · first Sat, 10 Jan 2027". */
export const describeDepartures = (departures = []) => {
  const live = departures.filter((d) => !d.cancelledAt)
  if (live.length === 0) {
    return departures.length === 0 ? '' : 'All departures cancelled'
  }
  const first = [...live].sort((a, b) => a.date.localeCompare(b.date))[0]
  return `${live.length} ${live.length === 1 ? 'departure' : 'departures'} · first ${formatDepartureDate(first.date)}`
}

/* ── The calendar grid ─────────────────────────────────────────────── */

export const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

export const MONTH_LABEL_FMT = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' })

/** 'YYYY-MM' of a date string, or of today. */
export const monthOf = (date) => (isIsoDate(date) ? date.slice(0, 7) : todayLocal().slice(0, 7))

export const addMonths = (yearMonth, n) => {
  const [y, m] = yearMonth.split('-').map(Number)
  const total = y * 12 + (m - 1) + n
  const ny = Math.floor(total / 12)
  const nm = (total % 12) + 1
  return `${ny}-${pad(nm)}`
}

export const monthLabel = (yearMonth) => {
  const [y, m] = yearMonth.split('-').map(Number)
  return MONTH_LABEL_FMT.format(new Date(y, m - 1, 1, 12))
}

/**
 * Weeks of a month, Sunday first, as rows of seven cells. A cell is a
 * 'YYYY-MM-DD' string or null for the blanks before the 1st and after the
 * last day. Always a whole number of weeks — 4 to 6 rows.
 */
export const monthGrid = (yearMonth) => {
  const [y, m] = yearMonth.split('-').map(Number)
  const first = new Date(y, m - 1, 1, 12)
  const daysInMonth = new Date(y, m, 0, 12).getDate()
  const lead = first.getDay() // 0 = Sunday
  const cells = []
  for (let i = 0; i < lead; i += 1) cells.push(null)
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(`${y}-${pad(m)}-${pad(d)}`)
  while (cells.length % 7 !== 0) cells.push(null)
  const rows = []
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7))
  return rows
}

/** The month the picker should open on: the first upcoming selected date, else today. */
export const initialPickerMonth = (dates, today = todayLocal()) => {
  const upcoming = sortUniqueDates(dates ?? []).find((d) => d >= today)
  return monthOf(upcoming ?? today)
}

/* ── Per-date price overrides ───────────────────────────────────────── */

/**
 * One editable row per ticket category: the category's own price for
 * reference and the override as a rupee string ('' = none, sells at base).
 */
export const overrideRowsFor = (departure, categories = []) => {
  const byCategory = new Map((departure?.prices ?? []).map((p) => [p.eventTicketCategoryId, p.pricePaise]))
  return categories.map((c) => ({
    eventTicketCategoryId: c.id,
    categoryName: c.categoryName,
    basePaise: c.pricePaise,
    override: byCategory.has(c.id) ? paiseToRupeeInput(byCategory.get(c.id)) : '',
  }))
}

export const validateOverrideRows = (rows) => {
  const errors = {}
  for (const r of rows) {
    if (String(r.override ?? '').trim() === '') continue
    const paise = rupeeInputToPaise(r.override)
    if (paise === null) errors[r.eventTicketCategoryId] = 'Enter a ₹ amount, or leave blank.'
  }
  return errors
}

/** Only the filled-in rows go to the API; an empty list clears every override. */
export const overridesToPayload = (rows) =>
  rows
    .filter((r) => String(r.override ?? '').trim() !== '')
    .map((r) => ({ eventTicketCategoryId: r.eventTicketCategoryId, pricePaise: rupeeInputToPaise(r.override) }))

/** How many of a departure's prices differ from the category's own. */
export const overrideCount = (departure, categories = []) => {
  const base = new Map(categories.map((c) => [c.id, c.pricePaise]))
  return (departure?.prices ?? []).filter((p) => base.has(p.eventTicketCategoryId) && base.get(p.eventTicketCategoryId) !== p.pricePaise).length
}
