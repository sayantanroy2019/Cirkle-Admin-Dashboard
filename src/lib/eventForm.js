import { isoToLocalInput, localInputToIso, paiseToRupeeInput, rupeeInputToPaise } from './format'
import { isInvalidWhatsAppGroupUrl, WHATSAPP_GROUP_ERROR } from './whatsappGroup'
import { cashbackRuleToForm, validateCashbackForm } from './cashbackRule'

/**
 * Shared shape, validation and payload-building for the event form, so create
 * and edit can't drift apart.
 *
 * Form state is all strings (what inputs give us), except the three social
 * requirement flags, which are booleans because they come from checkboxes.
 * Conversion to API types — rupees→paise, local datetime→ISO, ""→null —
 * happens only in the two payload builders at the bottom.
 *
 * Rules mirror the backend's validateEventFields:
 *   name, categoryId, cityId, startsAt and targetGroupSize are required on
 *   create; targetGroupSize must be a whole number > 0; startsAt must be in
 *   the future, but only when it's actually being sent.
 *
 * NOTE: the event's top-level `price` and `capacity` are vestigial as of ticket
 * categories. Price now lives per category and capacity is derived from
 * admitsCount × ticketQuantity, so this form no longer collects or sends
 * either — the backend defaults price to 0 and leaves capacity null.
 */

/**
 * Attendees must have these handles on their profile before they can buy or
 * request an invitation. Not retroactive — the backend evaluates them at
 * purchase time, so turning one on never invalidates tickets already sold.
 */
export const SOCIAL_REQUIREMENTS = [
  { key: 'requireFacebook', label: 'Require Facebook' },
  { key: 'requireInstagram', label: 'Require Instagram' },
  // Note the API spells this with a lowercase "i" — requireLinkedin.
  { key: 'requireLinkedin', label: 'Require LinkedIn' },
]

export const EVENT_TYPE_OPTIONS = [
  { id: 'open', label: 'Open — anyone can book' },
  { id: 'invite_only', label: 'Invite-only — attendees need an invitation' },
]

export const emptyEventForm = () => ({
  name: '',
  organizerId: '',
  categoryId: '',
  cityId: '',
  startsAt: '',
  endsAt: '',
  targetGroupSize: '',
  eventType: 'open',
  venueName: '',
  venueAddress: '',
  description: '',
  requireFacebook: false,
  requireInstagram: false,
  requireLinkedin: false,
  googleFormUrl: '',
  whatsappGroupUrl: '',
  whosGoingMin: '',
  platformFeeRupees: '',
  // Cashback on tickets (WALLETSHOPS.md decision 17): '' = none.
  cashbackType: '',
  cashbackAmount: '',
})

/** An API event → form strings. Nulls become '' so inputs stay controlled. */
export const eventToForm = (event) => ({
  name: event.name ?? '',
  organizerId: event.organizerId ?? '',
  categoryId: event.categoryId ?? '',
  cityId: event.cityId ?? '',
  startsAt: isoToLocalInput(event.startsAt),
  endsAt: isoToLocalInput(event.endsAt),
  targetGroupSize:
    event.targetGroupSize === null || event.targetGroupSize === undefined
      ? ''
      : String(event.targetGroupSize),
  eventType: event.eventType ?? 'open',
  venueName: event.venueName ?? '',
  venueAddress: event.venueAddress ?? '',
  description: event.description ?? '',
  requireFacebook: Boolean(event.requireFacebook),
  requireInstagram: Boolean(event.requireInstagram),
  requireLinkedin: Boolean(event.requireLinkedin),
  googleFormUrl: event.googleFormUrl ?? '',
  whatsappGroupUrl: event.whatsappGroupUrl ?? '',
  whosGoingMin: String(event.whosGoingMin ?? 0),
  // Stored in paise; the form edits rupees. 0 shows as '0'.
  platformFeeRupees: paiseToRupeeInput(event.platformFeePaise ?? 0),
  ...cashbackRuleToForm(event.cashback),
})

const parsePositiveInt = (value) => {
  const trimmed = String(value ?? '').trim()
  if (!trimmed) return null
  const n = Number(trimmed)
  return Number.isInteger(n) && n > 0 ? n : NaN
}

/**
 * `requireAll` — true on create, false on edit (where untouched fields are
 * simply not sent).
 * `enforceFutureStart` — the backend only rejects a past startsAt when the
 * field is in the request body, so edit passes false unless the date changed.
 */
export const validateEventForm = (form, { requireAll, enforceFutureStart }) => {
  const errors = {}

  if (requireAll || form.name !== undefined) {
    if (!form.name.trim()) errors.name = 'Enter an event name.'
  }
  if (requireAll) {
    if (!form.categoryId) errors.categoryId = 'Choose a category.'
    if (!form.cityId) errors.cityId = 'Choose a city.'
    if (!form.startsAt) errors.startsAt = 'Choose when the event starts.'
  }

  if (form.startsAt) {
    const iso = localInputToIso(form.startsAt)
    if (!iso) {
      errors.startsAt = 'That date and time isn’t valid.'
    } else if (enforceFutureStart && new Date(iso).getTime() <= Date.now()) {
      errors.startsAt = 'The start date and time must be in the future.'
    }
  }

  if (form.endsAt) {
    const endIso = localInputToIso(form.endsAt)
    const startIso = localInputToIso(form.startsAt)
    if (!endIso) {
      errors.endsAt = 'That date and time isn’t valid.'
    } else if (startIso && new Date(endIso) <= new Date(startIso)) {
      // Not a backend rule, but an end before the start is always a mistake.
      errors.endsAt = 'The end must be after the start.'
    }
  }

  if (String(form.whosGoingMin ?? '').trim()) {
    const n = Number(form.whosGoingMin)
    if (!Number.isInteger(n) || n < 0) {
      errors.whosGoingMin = 'Enter a whole number (0 = always show).'
    }
  }

  if (String(form.platformFeeRupees ?? '').trim()) {
    const paise = rupeeInputToPaise(form.platformFeeRupees)
    if (paise === null || paise < 0) {
      errors.platformFeeRupees = 'Enter a ₹ amount (0 = no fee).'
    }
  }

  // Mirrors the backend rule for the event's cashback (WALLETSHOPS.md
  // decision 17): a flat ₹1 to ₹10,000, or a whole percent 1 to 100.
  const cashback = validateCashbackForm(form)
  if (cashback.error) errors.cashbackAmount = cashback.error

  if (requireAll && !String(form.targetGroupSize).trim()) {
    errors.targetGroupSize = 'Enter a target group size.'
  } else if (String(form.targetGroupSize).trim()) {
    const n = parsePositiveInt(form.targetGroupSize)
    if (Number.isNaN(n)) errors.targetGroupSize = 'Enter a whole number above zero.'
  }

  // Mirrors the backend rule: only genuine Google Forms links, https only —
  // this URL is shown to applicants inside the consumer app's popup.
  const gform = String(form.googleFormUrl ?? '').trim()
  if (gform) {
    let ok = false
    try {
      const u = new URL(gform)
      ok =
        u.protocol === 'https:' &&
        ((u.hostname === 'docs.google.com' && u.pathname.startsWith('/forms/')) ||
          u.hostname === 'forms.gle')
    } catch {
      ok = false
    }
    if (!ok) {
      errors.googleFormUrl =
        'Paste a Google Forms link (docs.google.com/forms/… or forms.gle/…).'
    }
  }

  // Mirrors the backend rule: only a WhatsApp GROUP invite link — it renders
  // as a prominent "Join the WhatsApp group" button on the consumer event page.
  if (isInvalidWhatsAppGroupUrl(form.whatsappGroupUrl)) {
    errors.whatsappGroupUrl = WHATSAPP_GROUP_ERROR
  }

  return errors
}

/** Everything the create endpoint wants, with API types. */
export const formToCreatePayload = (form) => ({
  name: form.name.trim(),
  categoryId: form.categoryId,
  cityId: form.cityId,
  startsAt: localInputToIso(form.startsAt),
  endsAt: form.endsAt ? localInputToIso(form.endsAt) : null,
  targetGroupSize: Number(form.targetGroupSize),
  eventType: form.eventType,
  venueName: form.venueName.trim() || null,
  venueAddress: form.venueAddress.trim() || null,
  description: form.description.trim() || null,
  // Swagger allows null — an event can be created unassigned and linked later.
  organizerId: form.organizerId || null,
  requireFacebook: Boolean(form.requireFacebook),
  requireInstagram: Boolean(form.requireInstagram),
  requireLinkedin: Boolean(form.requireLinkedin),
  googleFormUrl: form.googleFormUrl.trim() || null,
  whatsappGroupUrl: form.whatsappGroupUrl.trim() || null,
  // Blank = 0 = always show the Who's Going section.
  whosGoingMin: String(form.whosGoingMin ?? '').trim() === '' ? 0 : Number(form.whosGoingMin),
  // Per-person platform fee, entered in rupees, sent in paise. Blank = 0.
  platformFeePaise: String(form.platformFeeRupees ?? '').trim() === '' ? 0 : (rupeeInputToPaise(form.platformFeeRupees) ?? 0),
  // { type: 'flat', amountPaise } | { type: 'percent', percent } | null.
  cashback: validateCashbackForm(form).payload ?? null,
})

/**
 * Only the fields that actually differ from `original`, in API types.
 *
 * An empty result means "nothing changed" — the caller must short-circuit
 * rather than send it, because an empty PATCH body is a 400.
 */
export const changedEventFields = (form, original, { datesDerived = false } = {}) => {
  const current = formToCreatePayload(form)
  const baseline = formToCreatePayload(eventToForm(original))

  const payload = {}
  for (const [key, value] of Object.entries(current)) {
    // startsAt/endsAt round-trip through local-input strings on both sides, so
    // comparing the built payloads avoids false diffs from formatting alone.
    // cashback is an object (or null): compare by value, not identity.
    const same = value !== null && typeof value === 'object'
      ? JSON.stringify(value) === JSON.stringify(baseline[key])
      : value === baseline[key]
    if (!same) payload[key] = value
  }
  // While a trip has departures its start and end are derived from them, and
  // the backend answers 409 to any attempt to send them. Never do.
  if (datesDerived) {
    delete payload.startsAt
    delete payload.endsAt
  }
  return payload
}
