import { describe, it, expect } from 'vitest'
import { tiersToRows, validateTierRows, maxDiscountPct, formatLadder, emptyTierRow } from './discountTiers'

// The venue form's discount ladder. These rules mirror the backend's
// normalizeTiers; a ladder that passes here is accepted there.

describe('tiersToRows', () => {
  it('turns API tiers into string rows', () => {
    expect(tiersToRows([{ people: 2, pct: 10 }])).toEqual([{ people: '2', pct: '10' }])
  })
  it('gives one empty row when there is nothing yet', () => {
    expect(tiersToRows([])).toEqual([emptyTierRow()])
    expect(tiersToRows(undefined)).toEqual([emptyTierRow()])
  })
})

describe('validateTierRows', () => {
  it('sorts by people and ignores blank rows', () => {
    const { tiers, errors } = validateTierRows([{ people: '4', pct: '20' }, emptyTierRow(), { people: '2', pct: '10' }])
    expect(errors).toBeUndefined()
    expect(tiers).toEqual([{ people: 2, pct: 10 }, { people: 4, pct: 20 }])
  })
  it('an empty ladder is allowed and means no discount', () => {
    expect(validateTierRows([emptyTierRow()])).toEqual({ tiers: [] })
    expect(validateTierRows([])).toEqual({ tiers: [] })
  })
  it('flags the offending row, not the whole ladder', () => {
    const { errors } = validateTierRows([{ people: '2', pct: '10' }, { people: '0', pct: '5' }, { people: '3', pct: '150' }])
    expect(errors[0]).toBeUndefined()
    expect(errors[1]).toMatch(/people/i)
    expect(errors[2]).toMatch(/percent/i)
  })
  it('rejects decimals and duplicate head counts', () => {
    expect(validateTierRows([{ people: '2.5', pct: '10' }]).errors[0]).toMatch(/whole number/)
    expect(validateTierRows([{ people: '2', pct: '10' }, { people: '2', pct: '15' }]).errors[1]).toMatch(/already a tier/)
  })
  it('a half-filled row is an error, not ignored', () => {
    expect(validateTierRows([{ people: '2', pct: '' }]).errors[0]).toBeTruthy()
  })
})

describe('display helpers', () => {
  it('maxDiscountPct is the top tier, 0 for none', () => {
    expect(maxDiscountPct([{ people: 2, pct: 10 }, { people: 4, pct: 20 }])).toBe(20)
    expect(maxDiscountPct([])).toBe(0)
  })
  it('formatLadder reads as a sentence', () => {
    expect(formatLadder([{ people: 3, pct: 15 }, { people: 2, pct: 10 }])).toBe('2 people 10% · 3 people 15%')
    expect(formatLadder([{ people: 1, pct: 5 }])).toBe('1 person 5%')
    expect(formatLadder([])).toBe('No discount')
    expect(formatLadder(undefined)).toBe('No discount')
  })
})
