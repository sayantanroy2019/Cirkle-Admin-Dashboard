import { describe, it, expect } from 'vitest'
import {
  cashbackRuleToForm, validateCashbackForm, describeCashbackRule, cashbackAmountLabel, CASHBACK_TYPE_OPTIONS,
} from './cashbackRule'

describe('cashbackRule form helpers', () => {
  it('offers flat and percent, and the amount label follows the kind', () => {
    expect(CASHBACK_TYPE_OPTIONS.map((o) => o.id)).toEqual(['flat', 'percent'])
    expect(cashbackAmountLabel('flat')).toBe('Amount (₹)')
    expect(cashbackAmountLabel('percent')).toBe('Percent of the amount paid')
  })

  it('maps an API rule to form strings and back', () => {
    expect(cashbackRuleToForm(null)).toEqual({ cashbackType: '', cashbackAmount: '' })
    expect(cashbackRuleToForm(undefined)).toEqual({ cashbackType: '', cashbackAmount: '' })
    expect(cashbackRuleToForm({ type: 'flat', amountPaise: 5000 })).toEqual({ cashbackType: 'flat', cashbackAmount: '50' })
    expect(cashbackRuleToForm({ type: 'flat', amountPaise: 1050 })).toEqual({ cashbackType: 'flat', cashbackAmount: '10.50' })
    expect(cashbackRuleToForm({ type: 'percent', percent: 10 })).toEqual({ cashbackType: 'percent', cashbackAmount: '10' })
    expect(validateCashbackForm(cashbackRuleToForm({ type: 'flat', amountPaise: 1050 })).payload).toEqual({ type: 'flat', amountPaise: 1050 })
    expect(validateCashbackForm(cashbackRuleToForm({ type: 'percent', percent: 10 })).payload).toEqual({ type: 'percent', percent: 10 })
  })

  it('no kind means no cashback, whatever is in the amount box', () => {
    expect(validateCashbackForm({ cashbackType: '', cashbackAmount: '50' })).toEqual({ payload: null })
  })

  it('a flat rule takes ₹1 to ₹10,000, in rupees, and refuses the rest', () => {
    expect(validateCashbackForm({ cashbackType: 'flat', cashbackAmount: ' 50 ' }).payload).toEqual({ type: 'flat', amountPaise: 5000 })
    expect(validateCashbackForm({ cashbackType: 'flat', cashbackAmount: '1' }).payload).toEqual({ type: 'flat', amountPaise: 100 })
    expect(validateCashbackForm({ cashbackType: 'flat', cashbackAmount: '10000' }).payload).toEqual({ type: 'flat', amountPaise: 1000000 })
    for (const bad of ['', '0', '0.5', '10001', '-5', 'fifty']) {
      expect(validateCashbackForm({ cashbackType: 'flat', cashbackAmount: bad }).error, bad).toMatch(/₹ amount from 1 to 10,000/)
    }
  })

  it('a percent rule takes a whole 1 to 100 and refuses the rest', () => {
    expect(validateCashbackForm({ cashbackType: 'percent', cashbackAmount: '10' }).payload).toEqual({ type: 'percent', percent: 10 })
    expect(validateCashbackForm({ cashbackType: 'percent', cashbackAmount: '100' }).payload).toEqual({ type: 'percent', percent: 100 })
    for (const bad of ['', '0', '2.5', '101', 'ten']) {
      expect(validateCashbackForm({ cashbackType: 'percent', cashbackAmount: bad }).error, bad).toMatch(/whole percent from 1 to 100/)
    }
    expect(validateCashbackForm({ cashbackType: 'points', cashbackAmount: '5' }).error).toMatch(/flat amount or a percent/)
  })

  it('describes a rule in a few words', () => {
    expect(describeCashbackRule(null)).toBe('No cashback')
    expect(describeCashbackRule({ type: 'flat', amountPaise: 5000 })).toBe('₹50 back')
    expect(describeCashbackRule({ type: 'percent', percent: 10 })).toBe('10% back')
  })
})
