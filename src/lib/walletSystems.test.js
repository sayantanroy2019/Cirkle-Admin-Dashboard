import { describe, it, expect } from 'vitest'
import { systemLabel, grantStatus, daysUntil, defaultExpiryDate, dateInputToIso, SPEND_AVENUES } from './walletSystems'

describe('walletSystems helpers', () => {
  it('names the three places cashback can be spent as the API keys them', () => {
    expect(SPEND_AVENUES.map((a) => a.key)).toEqual(['planHost', 'planJoiner', 'ticket'])
    for (const a of SPEND_AVENUES) expect(a.label.length).toBeGreaterThan(0)
  })

  it('labels the three switch positions and falls back to the id', () => {
    expect(systemLabel('event')).toBe('Event wallet')
    expect(systemLabel('walletshops')).toBe('Walletshops')
    expect(systemLabel('cashback')).toBe('Wallet Cashback')
    expect(systemLabel('mystery')).toBe('mystery')
  })

  it('maps grant statuses to a label and a tone', () => {
    expect(grantStatus('live')).toMatchObject({ label: 'Live' })
    expect(grantStatus('reversed').className).toMatch(/red/)
    expect(grantStatus('odd')).toMatchObject({ label: 'odd' })
  })

  it('counts whole days until an expiry and never goes negative', () => {
    const now = new Date('2026-12-17T10:00:00Z')
    expect(daysUntil('2026-12-27T10:00:00Z', now)).toBe(10)
    expect(daysUntil('2026-12-17T12:00:00Z', now)).toBe(1)
    expect(daysUntil('2026-12-01T00:00:00Z', now)).toBe(0)
  })

  it('builds the default expiry date from the setting and turns a date input into the end of that day', () => {
    const now = new Date(2026, 11, 17, 9, 30)
    expect(defaultExpiryDate(180, now)).toBe('2027-06-15')
    expect(defaultExpiryDate(1, now)).toBe('2026-12-18')
    const iso = dateInputToIso('2027-06-15')
    const d = new Date(iso)
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2027, 5, 15, 23])
    expect(dateInputToIso('')).toBeNull()
    expect(dateInputToIso('nonsense')).toBeNull()
  })
})
