import { formatPaise } from './format'

/**
 * The venue dashboard's wording (PLANS.md §7.6, §10.3), the same as in the
 * venue's own app, so an admin standing in for a venue reads the same words.
 */

/** "3 people" / "1 person" */
export const peopleText = (n) => `${n} ${n === 1 ? 'person' : 'people'}`

/** "2 of 3 passes scanned" */
export const scansText = (scanned, total) => `${scanned} of ${total} ${total === 1 ? 'pass' : 'passes'} scanned`

/** The settlement line: bill − discount against paid. differencePaise > 0 → still owed; < 0 → paid more. */
export function settlementText(plan) {
  if (plan.settled) return 'Settled'
  if (plan.billPaise === null || plan.billPaise === undefined) return 'Bill not entered'
  if (plan.differencePaise === 0) return 'Balanced — ready to settle'
  if (plan.differencePaise > 0) return `${formatPaise(plan.differencePaise)} still owed`
  return `${formatPaise(-plan.differencePaise)} over`
}

export const settlementTone = (plan) => {
  if (plan.settled) return 'green'
  if (plan.billPaise === null || plan.billPaise === undefined) return 'gray'
  return plan.differencePaise === 0 ? 'green' : 'amber'
}

/** Bill settled may only be pressed when the check balances (decision 46; open question 12, drawn so). */
export const canSettle = (plan) => !plan.settled && plan.billPaise !== null && plan.billPaise !== undefined && plan.differencePaise === 0
