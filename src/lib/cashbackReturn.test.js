import { describe, it, expect } from 'vitest'
import { cashbackPartLabel, cashbackReturnedLabel, returnCashbackPrompt } from './cashbackReturn'

describe('the cashback part of a payment (WALLETSHOPS.md §4A.3)', () => {
  it('names the split, the whole, and nothing when no cashback was used', () => {
    expect(cashbackPartLabel({ cashbackPaise: 29500, totalPaise: 59000 })).toBe('Paid with cashback · ₹295 of ₹590')
    expect(cashbackPartLabel({ cashbackPaise: 59000, totalPaise: 59000 })).toBe('Paid wholly with cashback · ₹590')
    expect(cashbackPartLabel({ cashbackPaise: 0, totalPaise: 59000 })).toBeNull()
    expect(cashbackPartLabel()).toBeNull()
  })

  it('says when and why the cashback went back, and nothing while it is still spent', () => {
    expect(cashbackReturnedLabel({ amountPaise: 29500, returnedAt: null })).toBeNull()
    expect(cashbackReturnedLabel(null)).toBeNull()
    const label = cashbackReturnedLabel({ amountPaise: 29500, returnedAt: '2026-12-26T09:40:00.000Z', returnReason: 'event cancelled' })
    expect(label).toMatch(/^Returned .*2026.* · event cancelled$/)
    expect(cashbackReturnedLabel({ returnedAt: '2026-12-26T09:40:00.000Z' })).toMatch(/^Returned /)
  })

  it('asks for the amount and a reason, and says to refund the money part first', () => {
    const prompt = returnCashbackPrompt(29500)
    expect(prompt).toContain('₹295')
    expect(prompt).toMatch(/refunded in Razorpay/)
    expect(prompt).toMatch(/audited/)
  })
})
