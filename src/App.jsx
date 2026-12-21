import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import RoleRoute from './components/RoleRoute'
import Layout from './components/Layout'
import LoginPage from './pages/LoginPage'
import OrganizersPage from './pages/OrganizersPage'
import OrganizerCreatePage from './pages/OrganizerCreatePage'
import OrganizerDetailPage from './pages/OrganizerDetailPage'
import EventsPage from './pages/EventsPage'
import EventCreatePage from './pages/EventCreatePage'
import EventDetailPage from './pages/EventDetailPage'
import OrdersPage from './pages/OrdersPage'
import OrderDetailPage from './pages/OrderDetailPage'
import TicketsPage from './pages/TicketsPage'
import TicketDetailPage from './pages/TicketDetailPage'
import RevenuePage from './pages/RevenuePage'
import InvitationsPage from './pages/InvitationsPage'
import UsersPage from './pages/UsersPage'
import UserDetailPage from './pages/UserDetailPage'
import AdminsPage from './pages/AdminsPage'
import AdminCreatePage from './pages/AdminCreatePage'
import AdminEditPage from './pages/AdminEditPage'
import FnbEventsPage from './pages/fnb/FnbEventsPage'
import FnbEventCreatePage from './pages/fnb/FnbEventCreatePage'
import FnbEventDetailPage from './pages/fnb/FnbEventDetailPage'
import WalletSettingsPage from './pages/fnb/WalletSettingsPage'
import WalletsPage from './pages/fnb/WalletsPage'
import PartnerVenuesPage from './pages/plans/PartnerVenuesPage'
import PartnerVenueCreatePage from './pages/plans/PartnerVenueCreatePage'
import PartnerVenueEditPage from './pages/plans/PartnerVenueEditPage'
import VenueDashboardPage from './pages/plans/VenueDashboardPage'
import VenueDashboardPlanPage from './pages/plans/VenueDashboardPlanPage'
import PlansPage from './pages/plans/PlansPage'
import PlanDetailPage from './pages/plans/PlanDetailPage'
import PlanSettingsPage from './pages/plans/PlanSettingsPage'
import PilotUsersPage from './pages/plans/PilotUsersPage'
import WalletSystemPage from './pages/wallets/WalletSystemPage'
import CashbackWalletsPage from './pages/wallets/CashbackWalletsPage'
import CashbackWalletDetailPage from './pages/wallets/CashbackWalletDetailPage'
import NotFoundPage from './pages/NotFoundPage'
import { LANDING_PATH } from './nav'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route path="/" element={<Navigate to={LANDING_PATH} replace />} />
            <Route path="/organizers" element={<OrganizersPage />} />
            {/* /new before /:id so it isn't swallowed as an organizer id. */}
            <Route path="/organizers/new" element={<OrganizerCreatePage />} />
            <Route path="/organizers/:id" element={<OrganizerDetailPage />} />

            <Route path="/events" element={<EventsPage />} />
            {/* /new before /:id so it isn't swallowed as an event id. */}
            <Route path="/events/new" element={<EventCreatePage />} />
            <Route path="/events/:id" element={<EventDetailPage />} />

            {/* Oversight — read-only. */}
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/orders/:id" element={<OrderDetailPage />} />
            <Route path="/tickets" element={<TicketsPage />} />
            <Route path="/tickets/:id" element={<TicketDetailPage />} />
            <Route path="/revenue" element={<RevenuePage />} />
            <Route path="/invitations" element={<InvitationsPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/users/:id" element={<UserDetailPage />} />

            {/* F&B vertical — Part 1: events, counter users, menus. */}
            <Route path="/fnb" element={<FnbEventsPage />} />
            {/* /new and /settings before /:id so they aren't swallowed as an event id. */}
            <Route path="/fnb/new" element={<FnbEventCreatePage />} />
            <Route path="/fnb/settings" element={<WalletSettingsPage />} />
            <Route path="/fnb/wallets" element={<WalletsPage />} />
            <Route path="/fnb/:id" element={<FnbEventDetailPage />} />

            {/* Plans (PLANS.md) — slice 1: partner venues, the token, oversight. */}
            <Route path="/venues" element={<PartnerVenuesPage />} />
            {/* /new before /:id so it isn't swallowed as a venue id. */}
            <Route path="/venues/new" element={<PartnerVenueCreatePage />} />
            <Route path="/venues/:id" element={<PartnerVenueEditPage />} />
            <Route path="/venues/:id/dashboard" element={<VenueDashboardPage />} />
            <Route path="/venues/:id/dashboard/:planId" element={<VenueDashboardPlanPage />} />
            <Route path="/plans" element={<PlansPage />} />
            {/* /settings before /:id so it isn't swallowed as a plan id. */}
            <Route path="/plans/settings" element={<PlanSettingsPage />} />
            <Route path="/plans/pilot" element={<PilotUsersPage />} />
            <Route path="/plans/:id" element={<PlanDetailPage />} />
            {/* Wallet systems (WALLETSHOPS.md §6): the switch and the cashback wallets. */}
            <Route path="/wallet-system" element={<WalletSystemPage />} />
            <Route path="/wallets" element={<CashbackWalletsPage />} />
            <Route path="/wallets/:userId" element={<CashbackWalletDetailPage />} />

            {/* The portal's one role gate. Nested inside Layout so a BD admin
                who types the URL still gets the sidebar around the refusal. */}
            <Route element={<RoleRoute />}>
              <Route path="/admins" element={<AdminsPage />} />
              {/* /new before /:id so it isn't swallowed as an admin id. */}
              <Route path="/admins/new" element={<AdminCreatePage />} />
              <Route path="/admins/:id" element={<AdminEditPage />} />
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
