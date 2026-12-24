import { describe, it, expect } from 'vitest'
import {
  MAX_DEPARTURES,
  addMonths,
  buildDeparturesPayload,
  cancelledDates,
  departureStatus,
  departuresAllowedFor,
  departuresFormDirty,
  departuresToForm,
  describeDepartures,
  describeDuration,
  durationToMinutes,
  formatDepartureDate,
  hasDepartures,
  initialPickerMonth,
  isIsoDate,
  isTimeOfDay,
  lockedDates,
  minutesToDuration,
  monthGrid,
  monthLabel,
  overrideCount,
  overrideRowsFor,
  overridesToPayload,
  validateDeparturesForm,
  validateOverrideRows,
} from './departures'

const trip = { categoryId: 'trip', eventType: 'open' }

describe('who may have departures', () => {
  it('allows an open trip and nothing else', () => {
    expect(departuresAllowedFor(trip)).toBe(true)
    expect(departuresAllowedFor({ categoryId: 'trip', eventType: 'invite_only' })).toBe(false)
    expect(departuresAllowedFor({ categoryId: 'party', eventType: 'open' })).toBe(false)
    expect(departuresAllowedFor(null)).toBe(false)
  })

  it('counts cancelled rows as departures — they still pin the dates', () => {
    expect(hasDepartures({ departures: [] })).toBe(false)
    expect(hasDepartures({})).toBe(false)
    expect(hasDepartures({ departures: [{ date: '2027-01-10', cancelledAt: '2026-12-01T00:00:00Z' }] })).toBe(true)
  })
})

describe('dates and times', () => {
  it('validates ISO dates by the calendar, not just the shape', () => {
    expect(isIsoDate('2027-02-28')).toBe(true)
    expect(isIsoDate('2027-02-29')).toBe(false) // not a leap year
    expect(isIsoDate('2028-02-29')).toBe(true)
    expect(isIsoDate('2027-13-01')).toBe(false)
    expect(isIsoDate('10-01-2027')).toBe(false)
    expect(isIsoDate(undefined)).toBe(false)
  })

  it('accepts a 24-hour time of day', () => {
    expect(isTimeOfDay('06:30')).toBe(true)
    expect(isTimeOfDay('23:59')).toBe(true)
    expect(isTimeOfDay('24:00')).toBe(false)
    expect(isTimeOfDay('6:30')).toBe(false)
    expect(isTimeOfDay('')).toBe(false)
  })

  it('formats a date without time-zone drift', () => {
    expect(formatDepartureDate('2027-01-10')).toBe('Sun, 10 Jan 2027')
    expect(formatDepartureDate('nope')).toBe('—')
  })
})

describe('duration', () => {
  it('round-trips minutes through days / hours / minutes', () => {
    expect(minutesToDuration(2 * 24 * 60 + 6 * 60 + 15)).toEqual({ days: '2', hours: '6', minutes: '15' })
    expect(minutesToDuration(90)).toEqual({ days: '0', hours: '1', minutes: '30' })
    expect(minutesToDuration(null)).toEqual({ days: '', hours: '', minutes: '' })
    expect(durationToMinutes({ days: '2', hours: '6', minutes: '15' })).toBe(2 * 24 * 60 + 6 * 60 + 15)
  })

  it('treats blank parts as zero and rejects fractions and negatives', () => {
    expect(durationToMinutes({ days: '', hours: '6', minutes: '' })).toBe(360)
    expect(durationToMinutes({ days: '', hours: '', minutes: '' })).toBe(0)
    expect(durationToMinutes({ days: '1.5', hours: '', minutes: '' })).toBeNaN()
    expect(durationToMinutes({ days: '', hours: '-1', minutes: '' })).toBeNaN()
  })

  it('describes a duration in words', () => {
    expect(describeDuration(2 * 24 * 60 + 6 * 60)).toBe('2 days 6 hrs')
    expect(describeDuration(60)).toBe('1 hr')
    expect(describeDuration(45)).toBe('45 min')
    expect(describeDuration(24 * 60)).toBe('1 day')
    expect(describeDuration(0)).toBe('—')
  })
})

describe('the form', () => {
  const saved = {
    departureTime: '06:30',
    departureDurationMinutes: 2 * 24 * 60,
    departures: [{ date: '2027-01-17' }, { date: '2027-01-10' }],
  }

  it('maps the saved settings to form strings, dates sorted', () => {
    expect(departuresToForm(saved)).toEqual({
      departureTime: '06:30',
      days: '2',
      hours: '0',
      minutes: '0',
      dates: ['2027-01-10', '2027-01-17'],
    })
    expect(departuresToForm({})).toEqual({ departureTime: '', days: '', hours: '', minutes: '', dates: [] })
  })

  it('passes a complete form', () => {
    const form = { departureTime: '06:30', days: '2', hours: '', minutes: '', dates: ['2027-01-10'] }
    expect(validateDeparturesForm(form, { today: '2026-12-24' })).toEqual({})
  })

  it('reports each missing piece', () => {
    const errs = validateDeparturesForm({ departureTime: '', days: '', hours: '', minutes: '', dates: [] }, { today: '2026-12-24' })
    expect(errs.departureTime).toMatch(/time of day/)
    expect(errs.duration).toMatch(/how long/)
    expect(errs.dates).toMatch(/at least one/)
  })

  it('refuses a NEW date in the past but keeps an existing one', () => {
    const base = { departureTime: '06:30', days: '1', hours: '', minutes: '', dates: ['2026-12-01', '2027-01-10'] }
    expect(validateDeparturesForm(base, { today: '2026-12-24' }).dates).toMatch(/in the past: 2026-12-01/)
    expect(validateDeparturesForm(base, { today: '2026-12-24', existingDates: ['2026-12-01'] })).toEqual({})
  })

  it('caps the count and the duration', () => {
    const many = Array.from({ length: MAX_DEPARTURES + 1 }, (_, i) => `2027-${String(1 + Math.floor(i / 28)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`)
    expect(validateDeparturesForm({ departureTime: '06:30', days: '1', hours: '', minutes: '', dates: many }, { today: '2026-12-24' }).dates).toMatch(/at most 100/)
    expect(validateDeparturesForm({ departureTime: '06:30', days: '61', hours: '', minutes: '', dates: ['2027-01-10'] }, { today: '2026-12-24' }).duration).toMatch(/sixty days/)
  })

  it('builds the payload sorted and de-duplicated, in minutes', () => {
    expect(buildDeparturesPayload({ departureTime: '06:30', days: '0', hours: '6', minutes: '', dates: ['2027-01-17', '2027-01-10', '2027-01-17'] })).toEqual({
      departureTime: '06:30',
      durationMinutes: 360,
      dates: ['2027-01-10', '2027-01-17'],
    })
  })

  it('knows when nothing has changed, whatever the click order', () => {
    const form = departuresToForm(saved)
    expect(departuresFormDirty(form, saved)).toBe(false)
    expect(departuresFormDirty({ ...form, dates: ['2027-01-17', '2027-01-10'] }, saved)).toBe(false)
    expect(departuresFormDirty({ ...form, dates: [...form.dates, '2027-01-24'] }, saved)).toBe(true)
    expect(departuresFormDirty({ ...form, hours: '6' }, saved)).toBe(true)
    expect(departuresFormDirty({ ...form, departureTime: '07:00' }, saved)).toBe(true)
  })
})

describe('saved departures', () => {
  const departures = [
    { date: '2027-01-10', startsAt: '2027-01-10T01:00:00Z', endsAt: '2027-01-12T01:00:00Z', ticketsSold: 2, liveHolds: 0, cancelledAt: null },
    { date: '2027-01-17', startsAt: '2027-01-17T01:00:00Z', endsAt: '2027-01-19T01:00:00Z', ticketsSold: 0, liveHolds: 1, cancelledAt: null },
    { date: '2027-01-24', startsAt: '2027-01-24T01:00:00Z', endsAt: '2027-01-26T01:00:00Z', ticketsSold: 0, liveHolds: 0, cancelledAt: '2026-12-20T00:00:00Z' },
    { date: '2027-01-31', startsAt: '2027-01-31T01:00:00Z', endsAt: '2027-02-02T01:00:00Z', ticketsSold: 0, liveHolds: 0, cancelledAt: null },
  ]

  it('locks the dates with tickets or a live checkout, with a reason', () => {
    const locked = lockedDates(departures)
    expect([...locked.keys()]).toEqual(['2027-01-10', '2027-01-17'])
    expect(locked.get('2027-01-10')).toBe('2 tickets sold')
    expect(locked.get('2027-01-17')).toBe('1 in checkout')
    expect(cancelledDates(departures)).toEqual(new Set(['2027-01-24']))
  })

  it('derives a status from cancellation and the end time', () => {
    const now = new Date('2027-01-15T00:00:00Z').getTime()
    expect(departureStatus(departures[0], now)).toBe('past')
    expect(departureStatus(departures[1], now)).toBe('upcoming')
    expect(departureStatus(departures[2], now)).toBe('cancelled')
  })

  it('summarises the live departures for the header', () => {
    expect(describeDepartures(departures)).toBe('3 departures · first Sun, 10 Jan 2027')
    expect(describeDepartures([departures[2]])).toBe('All departures cancelled')
    expect(describeDepartures([])).toBe('')
    expect(describeDepartures([departures[3]])).toBe('1 departure · first Sun, 31 Jan 2027')
  })
})

describe('the calendar grid', () => {
  it('lays a month out Sunday-first in whole weeks', () => {
    const rows = monthGrid('2027-01') // 1 Jan 2027 is a Friday
    expect(rows).toHaveLength(6)
    expect(rows[0]).toEqual([null, null, null, null, null, '2027-01-01', '2027-01-02'])
    expect(rows[5]).toEqual(['2027-01-31', null, null, null, null, null, null])
    expect(rows.flat().filter(Boolean)).toHaveLength(31)
    expect(monthGrid('2026-02').flat().filter(Boolean)).toHaveLength(28)
    expect(monthGrid('2026-02')).toHaveLength(4) // Feb 2026 starts on a Sunday
  })

  it('steps months across a year boundary', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
    expect(addMonths('2026-06', 18)).toBe('2027-12')
    expect(monthLabel('2027-01')).toBe('January 2027')
  })

  it('opens on the first upcoming selected date, else today', () => {
    expect(initialPickerMonth(['2026-11-01', '2027-03-05', '2027-02-10'], '2026-12-24')).toBe('2027-02')
    expect(initialPickerMonth(['2026-11-01'], '2026-12-24')).toBe('2026-12')
    expect(initialPickerMonth([], '2026-12-24')).toBe('2026-12')
  })
})

describe('per-date price overrides', () => {
  const categories = [
    { id: 'c1', categoryName: 'Standard', pricePaise: 250000 },
    { id: 'c2', categoryName: 'Premium', pricePaise: 400000 },
  ]
  const departure = { prices: [{ eventTicketCategoryId: 'c2', pricePaise: 450050 }] }

  it('builds one row per category with the override as rupees', () => {
    expect(overrideRowsFor(departure, categories)).toEqual([
      { eventTicketCategoryId: 'c1', categoryName: 'Standard', basePaise: 250000, override: '' },
      { eventTicketCategoryId: 'c2', categoryName: 'Premium', basePaise: 400000, override: '4500.50' },
    ])
  })

  it('validates filled rows only, and sends only those', () => {
    const rows = overrideRowsFor(departure, categories)
    expect(validateOverrideRows(rows)).toEqual({})
    expect(validateOverrideRows([{ ...rows[0], override: 'abc' }]).c1).toMatch(/₹ amount/)
    expect(overridesToPayload(rows)).toEqual([{ eventTicketCategoryId: 'c2', pricePaise: 450050 }])
    expect(overridesToPayload([{ ...rows[0], override: '2000' }, { ...rows[1], override: '' }])).toEqual([
      { eventTicketCategoryId: 'c1', pricePaise: 200000 },
    ])
  })

  it('counts only overrides that differ from the base price', () => {
    expect(overrideCount(departure, categories)).toBe(1)
    expect(overrideCount({ prices: [{ eventTicketCategoryId: 'c1', pricePaise: 250000 }] }, categories)).toBe(0)
    expect(overrideCount({ prices: [] }, categories)).toBe(0)
  })
})
