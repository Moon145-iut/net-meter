import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'

import AuthProvider from './context/AuthProvider'

import ProtectedRoute from './components/ProtectedRoute'
import PermissionRoute from './components/PermissionRoute'

import DashboardLayout from './layouts/DashboardLayout'

import Dashboard from './pages/Dashboard'
import Customers from './pages/Customers'
import Login from './pages/Login'
import Placeholder from './pages/Placeholder'
import RadiusAccounts from './pages/RadiusAccounts'
import InternetPlans from './pages/InternetPlans'
import NetworkSessions from './pages/NetworkSessions'
import Subscriptions from './pages/Subscriptions'
import Invoices from './pages/Invoices'
import Payments from './pages/Payments'
import SupportTickets from './pages/SupportTickets'
import Inventory from './pages/Inventory'
import RevenueGuard from './pages/RevenueGuard'

import { routePermissions } from './config/permissions'

const modules = [
  {
    path: 'reports',
    title: 'Reports and Analytics',
  },
  {
    path: 'settings',
    title: 'System Settings',
  },
]

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>

          {/* Public login page */}

          <Route
            path="/login"
            element={<Login />}
          />

          {/* Authentication required */}

          <Route element={<ProtectedRoute />}>

            <Route
              path="/"
              element={<DashboardLayout />}
            >

              {/* Dashboard */}

              <Route
                index
                element={
                  <PermissionRoute
                    permission={routePermissions['/']}
                  >
                    <Dashboard />
                  </PermissionRoute>
                }
              />

              {/* Customers */}

              <Route
                path="customers"
                element={
                  <PermissionRoute
                    permission={routePermissions['/customers']}
                  >
                    <Customers />
                  </PermissionRoute>
                }
              />

              {/* Internet Plans */}

              <Route
                path="plans"
                element={
                  <PermissionRoute
                    permission={routePermissions['/plans']}
                  >
                    <InternetPlans />
                  </PermissionRoute>
                }
              />

              {/* Subscriptions */}

              <Route
                path="subscriptions"
                element={
                  <PermissionRoute
                    permission={routePermissions['/subscriptions']}
                  >
                    <Subscriptions />
                  </PermissionRoute>
                }
              />

              {/* Invoices and Billing */}

              <Route
                path="invoices"
                element={
                  <PermissionRoute
                    permission={routePermissions['/invoices']}
                  >
                    <Invoices />
                  </PermissionRoute>
                }
              />

              {/* Payment Management */}

              <Route
                path="payments"
                element={
                  <PermissionRoute
                    permission={routePermissions['/payments']}
                  >
                    <Payments />
                  </PermissionRoute>
                }
              />

              {/* RADIUS Accounts */}

              <Route
                path="radius"
                element={
                  <PermissionRoute
                    permission={routePermissions['/radius']}
                  >
                    <RadiusAccounts />
                  </PermissionRoute>
                }
              />

              {/* Network Sessions */}

              <Route
                path="sessions"
                element={
                  <PermissionRoute
                    permission={routePermissions['/sessions']}
                  >
                    <NetworkSessions />
                  </PermissionRoute>
                }
              />

              {/* Support Tickets */}

              <Route
                path="tickets"
                element={
                  <PermissionRoute
                    permission={routePermissions['/tickets']}
                  >
                    <SupportTickets />
                  </PermissionRoute>
                }
              />

              {/* Inventory Management */}

              <Route
                path="inventory"
                element={
                  <PermissionRoute
                    permission="inventory.view"
                  >
                    <Inventory />
                  </PermissionRoute>
                }
              />

              {/* Upcoming modules */}

              {modules.map(({ path, title }) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <PermissionRoute
                      permission={routePermissions[`/${path}`]}
                    >
                      <Placeholder title={title} />
                    </PermissionRoute>
                  }
                />
              ))}
              {/* RevenueGuard */}

<Route
  path="revenueguard"
  element={
    <PermissionRoute
      permission="revenueguard.view"
    >
      <RevenueGuard />
    </PermissionRoute>
  }
/>

            </Route>
                
          </Route>

          {/* Unknown routes */}

          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />

        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}