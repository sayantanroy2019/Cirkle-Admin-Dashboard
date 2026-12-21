/**
 * The sidebar's sections, in display order.
 *
 * `administrativeOnly` marks the one role-gated item — admin-account
 * management. The same flag drives the nav rendering and the route guard in
 * App.jsx, so the two can't drift apart.
 *
 * `built: false` items render as present-but-inert placeholders, so the shape
 * of the portal is legible before every section exists. Flip the flag and add
 * the route as each section lands.
 */
export const NAV_GROUPS = [
  {
    label: 'Management',
    items: [
      { to: '/organizers', label: 'Organizers', built: true },
      { to: '/events', label: 'Events', built: true },
      // Plans (PLANS.md §10.2): the venues users can post plans at.
      { to: '/venues', label: 'Partner venues', built: true },
      // The plans pilot (PLANS.md §15): who may post while the founder pilots it, and who tried.
      { to: '/plans/pilot', label: 'Pilot users', built: true },
    ],
  },
  {
    label: 'Oversight',
    items: [
      { to: '/orders', label: 'Orders', built: true },
      { to: '/tickets', label: 'Tickets', built: true },
      { to: '/revenue', label: 'Revenue', built: true },
      { to: '/invitations', label: 'Invitations', built: true },
      { to: '/users', label: 'Users', built: true },
      // Plans (PLANS.md §10.1): every plan, who posted it, what they paid.
      { to: '/plans', label: 'Plans', built: true },
    ],
  },
  {
    // The F&B vertical (REAL-TIME-LIVE-PAYMENT-COLLECTION-SYSTEM.md, Part 1):
    // its own events, counter users and menus — separate from ticketing.
    label: 'Food & Beverage',
    items: [
      { to: '/fnb', label: 'F&B events', built: true },
      { to: '/fnb/settings', label: 'Wallet settings', built: true },
      { to: '/fnb/wallets', label: 'Wallets', built: true },
    ],
  },
  {
    // Wallet systems (WALLETSHOPS.md §6): the switch between the event wallet,
    // Walletshops and Wallet Cashback, and the cashback wallets themselves.
    label: 'Wallets',
    items: [
      { to: '/wallet-system', label: 'Wallet system', built: true },
      { to: '/wallets', label: 'Cashback wallets', built: true },
    ],
  },
  {
    label: 'Settings',
    items: [
      { to: '/admins', label: 'Admins', built: true, administrativeOnly: true },
      // Both roles can read the plan token; only administrative admins can
      // change it (the page and the backend both enforce that), so no nav gate.
      { to: '/plans/settings', label: 'Plan settings', built: true },
    ],
  },
]

/** Where an admin lands after login. The first management section. */
export const LANDING_PATH = '/organizers'
