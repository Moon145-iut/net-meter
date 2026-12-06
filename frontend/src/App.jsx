import {
  BrowserRouter,
  Routes,
  Route,
} from 'react-router-dom'

import DashboardLayout from './layouts/DashboardLayout'
import Dashboard from './pages/Dashboard'
import Placeholder from './pages/Placeholder'

const modules = [
  { path: 'customers', title: 'Customer Management' },
  { path: 'plans', title: 'Internet Plans' },
  { path: 'subscriptions', title: 'Subscriptions' },
  { path: 'invoices', title: 'Invoices and Billing' },
  { path: 'payments', title: 'Payment Management' },
  { path: 'radius', title: 'RADIUS Accounts' },
  { path: 'sessions', title: 'Network Sessions' },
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

          <Route index element={<Dashboard />} />

          {modules.map(({ path, title }) => (
            <Route
              key={path}
              path={path}
              element={<Placeholder title={title} />}
            />
          ))}

          <Route
            path="*"
            element={<Placeholder title="Page Not Found" />}
          />

        </Route>

      </Routes>

    </BrowserRouter>
  )
}