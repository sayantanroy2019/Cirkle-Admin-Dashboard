import { describe, it, expect } from 'vitest'
import { ruleLabel, kindLabel, monthLabel, spentByKindLine } from './cashbackRevenue'
import { formatPaise } from './format'

describe('the Cashback block labels (WALLETSHOPS.md §11 slice 5)', () => {
  it('names the rules and places in plain words, and leaves unknown ones as they are', () => {
    expect(ruleLabel('admin')).toBe('Granted by an admin')
    expect(ruleLabel('ticket_paid')).toBe('Earned on tickets')
    expect(ruleLabel('plan_bill_paid')).toBe('Earned on plan bills')
    expect(ruleLabel('refund')).toBe('Re-granted on a refund')
    expect(ruleLabel('something_new')).toBe('something_new')
    expect(kindLabel('ticket')).toBe('Tickets')
    expect(kindLabel('plan_bill')).toBe('Plan bills')
  })

  it('turns a month key into a short label', () => {
    expect(monthLabel('2026-12')).toBe('Dec 2026')
    expect(monthLabel('2027-01')).toBe('Jan 2027')
    expect(monthLabel('garbage')).toBe('garbage')
    expect(monthLabel(undefined)).toBe('')
  })

  it('summarises what was spent where, skipping empty places', () => {
    expect(spentByKindLine([{ kind: 'ticket', spentPaise: 29500 }, { kind: 'plan_bill', spentPaise: 3000 }], formatPaise)).toBe('Tickets ₹295 · Plan bills ₹30')
    expect(spentByKindLine([{ kind: 'ticket', spentPaise: 29500 }, { kind: 'plan_bill', spentPaise: 0 }], formatPaise)).toBe('Tickets ₹295')
    expect(spentByKindLine([], formatPaise)).toBe('Nothing spent yet')
  })
})
