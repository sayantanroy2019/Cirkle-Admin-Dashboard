/**
 * A partner venue's group-discount ladder (PLANS.md §7.7): [{ people, pct }].
 * The form edits it as rows of two text inputs; these helpers go between the
 * rows and the API shape, and mirror the backend's rules so the admin sees
 * the refusal before the round trip.
 */
export const TIER_RULES = Object.freeze({ maxTiers: 12, minPeople: 1, maxPeople: 100, minPct: 1, maxPct: 100 })

export const emptyTierRow = () => ({ people: '', pct: '' })

/** API tiers → form rows (always at least one row so the editor has somewhere to type). */
export const tiersToRows = (tiers) =>
  Array.isArray(tiers) && tiers.length > 0
    ? tiers.map((t) => ({ people: String(t.people), pct: String(t.pct) }))
    : [emptyTierRow()]

const wholeNumber = (value) => {
  const s = String(value ?? '').trim()
  if (!/^\d+$/.test(s)) return null
  return Number(s)
}

/**
 * Form rows → { tiers } sorted by people, or { errors } keyed by row index
 * (plus `errors.all` for ladder-wide problems). Blank rows are ignored. The
 * ladder is optional (decision 55): all rows blank means no discount, { tiers: [] }.
 */
export const validateTierRows = (rows) => {
  const errors = {}
  const filled = rows.map((r, i) => ({ ...r, i })).filter((r) => String(r.people).trim() !== '' || String(r.pct).trim() !== '')
  if (filled.length === 0) return { tiers: [] }
  if (filled.length > TIER_RULES.maxTiers) return { errors: { all: `At most ${TIER_RULES.maxTiers} tiers.` } }

  const seen = new Map()
  const tiers = []
  for (const r of filled) {
    const people = wholeNumber(r.people)
    const pct = wholeNumber(r.pct)
    if (people === null || people < TIER_RULES.minPeople || people > TIER_RULES.maxPeople) {
      errors[r.i] = `People must be a whole number from ${TIER_RULES.minPeople} to ${TIER_RULES.maxPeople}.`
      continue
    }
    if (pct === null || pct < TIER_RULES.minPct || pct > TIER_RULES.maxPct) {
      errors[r.i] = `Discount must be a whole percent from ${TIER_RULES.minPct} to ${TIER_RULES.maxPct}.`
      continue
    }
    if (seen.has(people)) {
      errors[r.i] = `There is already a tier for ${people} people.`
      continue
    }
    seen.set(people, true)
    tiers.push({ people, pct })
  }
  if (Object.keys(errors).length > 0) return { errors }
  tiers.sort((a, b) => a.people - b.people)
  return { tiers }
}

/** The top of the ladder — what the app advertises as "up to". 0 for none. */
export const maxDiscountPct = (tiers) => (tiers ?? []).reduce((m, t) => Math.max(m, t.pct), 0)

/** [{2,10},{3,15}] → "2 people 10% · 3 people 15%" — the table cell. No ladder → "No discount". */
export const formatLadder = (tiers) => {
  if (!Array.isArray(tiers) || tiers.length === 0) return 'No discount'
  return [...tiers]
    .sort((a, b) => a.people - b.people)
    .map((t) => `${t.people} ${t.people === 1 ? 'person' : 'people'} ${t.pct}%`)
    .join(' · ')
}
