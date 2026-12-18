import { describe, it, expect } from 'vitest'
import { peopleText, scansText, settlementText, settlementTone, canSettle } from './venueDashboard'

describe('venue dashboard wording', () => {
  it('counts people and scans in plain words', () => {
    expect(peopleText(1)).toBe('1 person')
    expect(peopleText(5)).toBe('5 people')
    expect(scansText(1, 1)).toBe('1 of 1 pass scanned')
    expect(scansText(2, 3)).toBe('2 of 3 passes scanned')
  })

  it('reads the settlement check: not entered, owed, over, balanced, settled', () => {
    expect(settlementText({ settled: false, billPaise: null, differencePaise: null })).toBe('Bill not entered')
    expect(settlementTone({ settled: false, billPaise: null })).toBe('gray')
    expect(settlementText({ settled: false, billPaise: 300000, differencePaise: 200000 })).toBe('₹2,000 still owed')
    expect(settlementTone({ settled: false, billPaise: 300000, differencePaise: 200000 })).toBe('amber')
    expect(settlementText({ settled: false, billPaise: 300000, differencePaise: -5000 })).toBe('₹50 over')
    expect(settlementText({ settled: false, billPaise: 300000, differencePaise: 0 })).toBe('Balanced — ready to settle')
    expect(settlementTone({ settled: false, billPaise: 300000, differencePaise: 0 })).toBe('green')
    expect(settlementText({ settled: true, billPaise: 300000, differencePaise: 0 })).toBe('Settled')
  })

  it('allows Bill settled only when the check balances and nothing is settled yet', () => {
    expect(canSettle({ settled: false, billPaise: 300000, differencePaise: 0 })).toBe(true)
    expect(canSettle({ settled: false, billPaise: 300000, differencePaise: 100 })).toBe(false)
    expect(canSettle({ settled: false, billPaise: null, differencePaise: null })).toBe(false)
    expect(canSettle({ settled: true, billPaise: 300000, differencePaise: 0 })).toBe(false)
  })
})
