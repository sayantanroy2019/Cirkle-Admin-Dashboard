import api from './client'

/**
 * A trip's departures — the dates it leaves on. Only an open-to-all trip
 * may have them; the backend answers 409 `departures_not_allowed` otherwise.
 *
 * PUT replaces the whole date list: dates missing from the body are removed
 * (409 `departure_has_tickets` if one has sold tickets or a live checkout),
 * new ones are added (400 `departure_in_past` if already gone), and every
 * departure's start and end are recomputed from the time and duration.
 */

export const getDepartures = async (eventId) => {
  const { data } = await api.get(`/admin/events/${eventId}/departures`)
  return data // { departureTime, departureDurationMinutes, departures }
}

export const replaceDepartures = async (eventId, payload) => {
  const { data } = await api.put(`/admin/events/${eventId}/departures`, payload)
  return data // settings + departures + { added, removed, kept }
}

/** Soft-cancel one date. Its tickets stay; refunds are handled by hand. */
export const cancelDeparture = async (eventId, departureId, reason) => {
  const { data } = await api.post(`/admin/events/${eventId}/departures/${departureId}/cancel`, {
    reason: reason || undefined,
  })
  return data.departure
}

/** Per-date price overrides, one per category. An empty list clears them. */
export const setDeparturePrices = async (eventId, departureId, prices) => {
  const { data } = await api.put(
    `/admin/events/${eventId}/departures/${departureId}/prices`,
    { prices },
  )
  return data.departure
}
