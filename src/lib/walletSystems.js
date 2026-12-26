/**
 * Wallet systems (WALLETSHOPS.md): the three positions of the switch and the
 * small pure helpers the wallet pages share. No API calls here.
 */
export const WALLET_SYSTEMS = [
  {
    id: 'event',
    label: 'Event wallet',
    description: 'The F&B wallet: attendees add money at a live event and pay stalls by QR. Exactly as it runs today.',
  },
  {
    id: 'walletshops',
    label: 'Walletshops',
    description: 'A balance the user loads and spends on tickets and bills. Not to go live until a licensed issuer holds the money (WALLETSHOPS.md §8).',
  },
  {
    id: 'cashback',
    label: 'Wallet Cashback',
    description: 'Nobody adds money. The wallet holds cashback Cirkle grants, spendable on tickets and bills, never on plan tokens.',
  },
]

export const systemLabel = (id) => WALLET_SYSTEMS.find((s) => s.id === id)?.label ?? id

/**
 * The three places cashback can be spent (WALLETSHOPS.md decision 14), keyed
 * as the API's `cashbackSpend` object is. Each is a switch an administrative
 * admin flips at will; off hides the button and the server refuses it.
 */
export const SPEND_AVENUES = [
  { key: 'planHost', label: 'Paying the bill of a plan they posted', hint: 'The Pay bill page of a plan the user hosts.' },
  { key: 'planJoiner', label: 'Paying the bill of a plan they joined', hint: 'The Pay bill page of a plan the user joined.' },
  { key: 'ticket', label: 'Buying an event ticket', hint: 'Any event on sale: a trip, a club night, anything.' },
]

const GRANT_STATUS = {
  live: { label: 'Live', className: 'bg-green-50 text-green-700' },
  spent: { label: 'Spent', className: 'bg-gray-100 text-gray-600' },
  expired: { label: 'Expired', className: 'bg-gray-100 text-gray-600' },
  reversed: { label: 'Reversed', className: 'bg-red-50 text-red-700' },
}
export const grantStatus = (status) => GRANT_STATUS[status] ?? { label: status, className: 'bg-gray-100 text-gray-600' }

/** Whole days from now until an ISO instant; never negative. */
export const daysUntil = (iso, now = new Date()) => Math.max(0, Math.ceil((new Date(iso).getTime() - now.getTime()) / 86400000))

/** Local calendar date, N days from now, as an <input type="date"> value. */
export const defaultExpiryDate = (expiryDays, now = new Date()) => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + Number(expiryDays || 0))
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** An <input type="date"> value → the end of that local day as an ISO instant; '' → null (let the server use the setting). */
export const dateInputToIso = (value) => {
  if (!value) return null
  const [y, m, d] = value.split('-').map(Number)
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d, 23, 59, 59).toISOString()
}
