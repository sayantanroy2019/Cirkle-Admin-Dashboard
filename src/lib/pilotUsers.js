/**
 * The plans pilot (PLANS.md §15): helpers for the Pilot users page.
 */

/** One number per line, or comma/semicolon separated; blanks dropped; order kept; exact repeats collapsed (the server flags normalised duplicates). */
export function splitPhoneInput(text) {
  const seen = new Set()
  const out = []
  for (const raw of String(text ?? '').split(/[\n,;]+/)) {
    const s = raw.trim()
    if (!s || seen.has(s)) continue
    seen.add(s)
    out.push(s)
  }
  return out
}

export const PILOT_MODES = [
  { id: 'pilot', label: 'Pilot', text: 'Only the numbers on the list can post a plan. Everyone else sees the waitlist message and lands on Attempted users.' },
  { id: 'everyone', label: 'Everyone', text: 'Anyone with a complete profile can post a plan. The list is kept but not consulted.' },
]

export const modeLabel = (id) => PILOT_MODES.find((m) => m.id === id)?.label ?? id

export const sourceLabel = (source) => (source === 'waitlist' ? 'From waitlist' : 'Added by admin')

/** What a previewed batch will do, in words. */
export function previewSummary(rows) {
  const n = (status) => rows.filter((r) => r.status === status).length
  const counts = { new: n('new'), already_listed: n('already_listed'), duplicate: n('duplicate'), invalid: n('invalid') }
  const parts = []
  parts.push(`${counts.new} ${counts.new === 1 ? 'number' : 'numbers'} to add`)
  if (counts.already_listed) parts.push(`${counts.already_listed} already on the list`)
  if (counts.duplicate) parts.push(`${counts.duplicate} repeated`)
  if (counts.invalid) parts.push(`${counts.invalid} could not be read`)
  return { counts, text: parts.join(' · '), canSave: counts.new > 0 && counts.invalid === 0 }
}

export const PREVIEW_STATUS = {
  new: { label: 'Will be added', tone: 'green' },
  already_listed: { label: 'Already listed', tone: 'gray' },
  duplicate: { label: 'Repeated above', tone: 'gray' },
  invalid: { label: 'Not a number', tone: 'red' },
}
