/**
 * Labels for the Cashback block on Revenue (WALLETSHOPS.md §11 slice 5):
 * the grant rules, the places cashback is spent, and a month key as the
 * server sends it ('YYYY-MM', IST).
 */
const RULE_LABELS = {
  admin: 'Granted by an admin',
  ticket_paid: 'Earned on tickets',
  plan_bill_paid: 'Earned on plan bills',
  refund: 'Re-granted on a refund',
}
const KIND_LABELS = { ticket: 'Tickets', plan_bill: 'Plan bills' }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const ruleLabel = (rule) => RULE_LABELS[rule] ?? rule
export const kindLabel = (kind) => KIND_LABELS[kind] ?? kind

/** '2026-12' → 'Dec 2026'; anything else is returned as is. */
export function monthLabel(key) {
  const m = /^(\d{4})-(\d{2})$/.exec(key ?? '')
  if (!m) return key ?? ''
  const idx = Number(m[2]) - 1
  return MONTHS[idx] ? `${MONTHS[idx]} ${m[1]}` : key
}

/** 'Tickets ₹295 · Plan bills ₹30' from the by-place rows, skipping places with nothing spent. */
export function spentByKindLine(rows, formatPaise) {
  const parts = (rows ?? []).filter((r) => r.spentPaise > 0).map((r) => `${kindLabel(r.kind)} ${formatPaise(r.spentPaise)}`)
  return parts.length ? parts.join(' · ') : 'Nothing spent yet'
}
