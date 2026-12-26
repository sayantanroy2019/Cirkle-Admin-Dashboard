import { paiseToRupeeInput, rupeeInputToPaise } from './format'

/**
 * Cashback earning rules (WALLETSHOPS.md §4A.2, decisions 16 and 17): the one
 * rule a partner venue or an event may carry. Over the API it is
 *   { type: 'flat', amountPaise }  |  { type: 'percent', percent }  |  null
 * The form holds two strings: which kind, and the amount — rupees for a flat
 * rule, a whole percent for a percent rule. Shared by the venue form and the
 * event form so the two cannot drift apart. Mirrors the backend's limits.
 */
export const CASHBACK_TYPE_OPTIONS = [
  { id: 'flat', label: 'Flat amount (₹) on every payment' },
  { id: 'percent', label: 'Percent of the amount paid' },
]
export const FLAT_MIN_RUPEES = 1
export const FLAT_MAX_RUPEES = 10000
export const PERCENT_MIN = 1
export const PERCENT_MAX = 100

/** API rule (or null) → the two form strings. */
export const cashbackRuleToForm = (rule) => ({
  cashbackType: rule?.type ?? '',
  cashbackAmount: !rule ? '' : rule.type === 'flat' ? paiseToRupeeInput(rule.amountPaise) : String(rule.percent),
})

/** Form strings → { payload } (null for no cashback) or { error } for the amount field. */
export const validateCashbackForm = ({ cashbackType, cashbackAmount }) => {
  if (!cashbackType) return { payload: null }
  const raw = String(cashbackAmount ?? '').trim()
  if (cashbackType === 'flat') {
    const paise = rupeeInputToPaise(raw)
    if (paise === null || paise < FLAT_MIN_RUPEES * 100 || paise > FLAT_MAX_RUPEES * 100) {
      return { error: `Enter a ₹ amount from ${FLAT_MIN_RUPEES} to ${FLAT_MAX_RUPEES.toLocaleString('en-IN')}.` }
    }
    return { payload: { type: 'flat', amountPaise: paise } }
  }
  if (cashbackType === 'percent') {
    const n = raw === '' ? NaN : Number(raw)
    if (!Number.isInteger(n) || n < PERCENT_MIN || n > PERCENT_MAX) {
      return { error: `Enter a whole percent from ${PERCENT_MIN} to ${PERCENT_MAX}.` }
    }
    return { payload: { type: 'percent', percent: n } }
  }
  return { error: 'Choose a flat amount or a percent.' }
}

/** "₹50 back" / "10% back" / "No cashback", for lists and hints. */
export const describeCashbackRule = (rule) => {
  if (!rule) return 'No cashback'
  if (rule.type === 'flat') return `₹${paiseToRupeeInput(rule.amountPaise)} back`
  return `${rule.percent}% back`
}

/** The amount input's label, by kind. */
export const cashbackAmountLabel = (cashbackType) =>
  cashbackType === 'percent' ? 'Percent of the amount paid' : 'Amount (₹)'
