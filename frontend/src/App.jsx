import {
  BrowserRouter,
  Routes,
  Route,
} from 'react-router-dom'

import DashboardLayout from './layouts/DashboardLayout'

import Dashboard from './pages/Dashboard'
import Placeholder from './pages/Placeholder'
import RadiusAccounts from './pages/RadiusAccounts'
import InternetPlans from './pages/InternetPlans'
import NetworkSessions from './pages/NetworkSessions'


// Only modules that are not implemented yet.
const modules = [
  { path: 'customers', title: 'Customer Management' },
  { path: 'subscriptions', title: 'Subscriptions' },
  { path: 'invoices', title: 'Invoices and Billing' },
  { path: 'payments', title: 'Payment Management' },
  { path: 'tickets', title: 'Support Tickets' },
  { path: 'inventory', title: 'Inventory Management' },
  { path: 'reports', title: 'Reports and Analytics' },
  { path: 'settings', title: 'System Settings' },
]


export default function App() {
  return (
    <BrowserRouter>

      <Routes>

        <Route path="/" element={<DashboardLayout />}>

          {/* Dashboard */}

          <Route index element={<Dashboard />} />


          {/* Implemented modules */}

          <Route
            path="radius"
            element={<RadiusAccounts />}
          />

          <Route
            path="plans"
            element={<InternetPlans />}
          />

          <Route
            path="sessions"
            element={<NetworkSessions />}
          />


          {/* Upcoming modules */}

          {modules.map(({ path, title }) => (

            <Route
              key={path}
              path={path}
              element={<Placeholder title={title} />}
            />

          ))}

        </Route>

      </Routes>

    </BrowserRouter>
  )
}