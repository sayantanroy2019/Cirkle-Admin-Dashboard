import api from './client'

/**
 * Plans (backend src/plans, mounted at /admin/plans — PLANS.md §10).
 * Money is paise; the plans list uses the standard { data, total, limit, offset }.
 * Venues are a short unpaginated list.
 */

const clean = (params = {}) => {
  const out = {}
  for (const [k, v] of Object.entries(params)) if (v !== '' && v !== null && v !== undefined) out[k] = v
  return out
}

/* ── Plans (oversight, read-only) ──────────────────────────────────── */

export const listPlans = async (params) => {
  const { data } = await api.get('/admin/plans', { params: clean(params) })
  return { rows: data.data ?? [], total: data.total ?? 0, limit: data.limit ?? 50, offset: data.offset ?? 0 }
}
export const getPlan = async (id) => (await api.get(`/admin/plans/${id}`)).data.plan
/** The cashback half of refunding a bill payment (WALLETSHOPS.md §4A.3); audited, needs the refunds capability. */
export const returnBillPaymentCashback = async (planId, paymentId, reason) =>
  (await api.post(`/admin/plans/${planId}/bill/payments/${paymentId}/return-cashback`, { reason })).data

/* ── Partner venues (§10.2) ────────────────────────────────────────── */

/** → [{ id, name, area, city, mapUrl, loginPhone, discountTiers, maxDiscountPct, isActive, planCount, … }] */
export const listVenues = async (params) => (await api.get('/admin/plans/venues', { params: clean(params) })).data.venues
export const getVenue = async (id) => (await api.get(`/admin/plans/venues/${id}`)).data.venue
/** 400 carries { error: 'invalid_venue', message, fields: { name?, area?, cityId?, … } } */
export const createVenue = async (payload) => (await api.post('/admin/plans/venues', payload)).data.venue
export const updateVenue = async (id, payload) => (await api.patch(`/admin/plans/venues/${id}`, payload)).data.venue

/* ── The venue dashboard, for admins (§10.3; founder's call, 17 Dec 2026) ── */

/** → { venue, when, plans: [{ id, name, startsAt, poster: { firstName }, headcount, partiesScanned, partiesTotal, discountPct, billPaise, paidPaise, settled, differencePaise, … }] } */
export const getVenueDashboard = async (venueId, when) => (await api.get(`/admin/plans/venues/${venueId}/dashboard`, { params: clean({ when }) })).data
/** → { venue, plan } with the plan's parties (first names, scan state) and payments, as the venue sees them. */
export const getVenueDashboardPlan = async (venueId, planId) => (await api.get(`/admin/plans/venues/${venueId}/dashboard/plans/${planId}`)).data
/** Administrative only, audited. 409 { error: 'settled' } once the bill is settled; 400 invalid_bill. */
export const setVenueDashboardBill = async (venueId, planId, billPaise) => (await api.put(`/admin/plans/venues/${venueId}/dashboard/plans/${planId}/bill`, { billPaise })).data
/** Administrative only, audited. 409 { error: 'not_balanced', differencePaise } unless bill − discount = paid; 409 no_bill. */
export const settleVenueDashboardBill = async (venueId, planId) => (await api.post(`/admin/plans/venues/${venueId}/dashboard/plans/${planId}/settle`)).data

/* ── The plan token (§10.1) ────────────────────────────────────────── */

/** → { tokenPaise, gstPercentage, updatedAt } */
export const getPlanSettings = async () => (await api.get('/admin/plans/settings')).data.settings
export const updatePlanSettings = async (payload) => (await api.put('/admin/plans/settings', payload)).data.settings

/* ── Revenue lines (slice 5) ───────────────────────────────────────── */

/**
 * → { tokens: { basePaise, gstPaise, totalPaise, paymentCount, postCount, joinCount, people, refundedPaise },
 *     bills:  { plansBilled, plansSettled, plansUnsettled, billedPaise, grossPaidPaise, discountPaise, chargedPaise, paymentCount, refundedPaise },
 *     plans:  { live, upcoming, past } }
 * Tokens are Cirkle's revenue; bill payments are the venues' money passed through.
 */
export const getPlansRevenue = async () => (await api.get('/admin/revenue/plans')).data

/** The same lines per partner venue, busiest first; the standard paginated shape. */
export const listPlansRevenueByVenue = async (params) => {
  const { data } = await api.get('/admin/revenue/plans/by-venue', { params: clean(params) })
  return { rows: data.data ?? [], total: data.total ?? 0, limit: data.limit ?? 50, offset: data.offset ?? 0 }
}

/** The per-field errors a 400 carries, or {} — so a form can mark the fields. */
export const fieldErrors = (err) => {
  const fields = err?.response?.status === 400 ? err?.response?.data?.fields : null
  return fields && typeof fields === 'object' ? fields : {}
}

/* ── The plans pilot (§15, decision 57) ─────────────────────────────── */

/** → { mode: 'pilot' | 'everyone', updatedAt, users: [{ id, phone, note, source, addedAt, addedBy, user: { id, firstName, city } | null, plansPosted }], attempted: [{ userId, phone, firstName, city, firstAttemptAt, lastAttemptAt, attempts, status: 'waitlisted' | 'added', pilotUserId }] } */
export const getPilot = async () => (await api.get('/admin/plans/pilot')).data
/** Administrative only, audited. 400 invalid_mode. */
export const updatePilotMode = async (mode) => (await api.put('/admin/plans/pilot/mode', { mode })).data
/** Nothing saved. → [{ input, phone, status: 'new' | 'already_listed' | 'duplicate' | 'invalid', user: { firstName, city } | null }] */
export const previewPilotPhones = async (phones) => (await api.post('/admin/plans/pilot/preview', { phones })).data.rows
/** Administrative only, audited. phones typed/pasted, or userIds from the Attempted tab. 400 invalid_phones { invalid }. → { added, alreadyListed, ...getPilot() } */
export const addPilotUsers = async ({ phones, userIds, note }) => (await api.post('/admin/plans/pilot/users', { phones, userIds, note })).data
/** Administrative only, audited. → getPilot() shape. */
export const removePilotUser = async (id) => (await api.delete(`/admin/plans/pilot/users/${id}`)).data
