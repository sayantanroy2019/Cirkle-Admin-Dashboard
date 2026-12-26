import api from './client'
import { DEFAULT_LIMIT } from './oversight'

/**
 * Wallet systems (WALLETSHOPS.md §6): the switch and the cashback settings,
 * the cashback wallets, grants and reversals. All money fields are paise.
 */
const clean = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined))

export const getWalletSettings = async () => (await api.get('/admin/wallet-systems/settings')).data.settings
export const updateWalletSettings = async (payload) => (await api.put('/admin/wallet-systems/settings', payload)).data.settings

/** Filters: search (name or phone). → { rows, total, limit, offset } for usePaginatedList. */
export const listWallets = async (params) => {
  const { data } = await api.get('/admin/wallet-systems/wallets', { params: clean(params) })
  return { rows: data.data ?? [], total: data.total ?? 0, limit: data.limit ?? DEFAULT_LIMIT, offset: data.offset ?? 0 }
}

/** → { user, wallet | null, grants, entries, settings } */
export const getWallet = async (userId) => (await api.get(`/admin/wallet-systems/wallets/${userId}`)).data
/** payload: { amountPaise, reason, expiresAt? } → the detail shape plus `grant` */
export const grantCashback = async (userId, payload) => (await api.post(`/admin/wallet-systems/wallets/${userId}/cashback`, payload)).data
export const reverseCashbackGrant = async (grantId, reason) => (await api.post(`/admin/wallet-systems/grants/${grantId}/reverse`, { reason })).data

/**
 * The Cashback block on Revenue (WALLETSHOPS.md §11 slice 5): totals,
 * by rule, by place and the last twelve months. A liability, never revenue.
 */
export const getCashbackRevenue = async () => (await api.get('/admin/revenue/cashback')).data
