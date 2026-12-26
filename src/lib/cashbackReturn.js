import { formatDateTime, formatPaise } from './format'

/**
 * The cashback part of a payment on the admin's order and plan pages
 * (WALLETSHOPS.md §4A.3). A purchase paid partly with Cirkle cashback has
 * two halves: what the wallet covered and what Razorpay collected. Refunds
 * are by hand today, so the admin refunds the money half in Razorpay and
 * presses Return cashback for the other; the wallet never goes negative.
 */

/** 'Paid with cashback · ₹295 of ₹590' | 'Paid wholly with cashback · ₹590' | null when none. */
export function cashbackPartLabel({ cashbackPaise = 0, totalPaise = 0 } = {}) {
  if (!(cashbackPaise > 0)) return null
  if (cashbackPaise >= totalPaise) return `Paid wholly with cashback · ${formatPaise(cashbackPaise)}`
  return `Paid with cashback · ${formatPaise(cashbackPaise)} of ${formatPaise(totalPaise)}`
}

/** 'Returned 26 Dec 2026, 3:10 pm · event cancelled' | null while the cashback is still spent. */
export function cashbackReturnedLabel(cashback) {
  if (!cashback?.returnedAt) return null
  return `Returned ${formatDateTime(cashback.returnedAt)}${cashback.returnReason ? ` · ${cashback.returnReason}` : ''}`
}

/** The confirm-and-reason prompt before returning cashback; the reason is audited and shown to the user. */
export function returnCashbackPrompt(amountPaise) {
  return `Return ${formatPaise(amountPaise)} of cashback to this user's wallet? Do this once the money part has been refunded in Razorpay. Why? (audited; the user sees this line)`
}
