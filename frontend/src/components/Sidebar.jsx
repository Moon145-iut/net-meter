import { NavLink } from 'react-router-dom'

import {
  Network,
  LayoutDashboard,
  Users,
  Wifi,
  Repeat,
  Receipt,
  Wallet,
  ShieldCheck,
  Activity,
  Headphones,
  Package,
  BarChart3,
  Settings,
  X,
} from 'lucide-react'

import { useAuth } from '../context/AuthContext'
import { routePermissions } from '../config/permissions'

const navigation = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard },
  { name: 'Customers', path: '/customers', icon: Users },
  { name: 'Internet Plans', path: '/plans', icon: Wifi },
  { name: 'Subscriptions', path: '/subscriptions', icon: Repeat },
  { name: 'Invoices', path: '/invoices', icon: Receipt },
  { name: 'Payments', path: '/payments', icon: Wallet },
  { name: 'RADIUS Accounts', path: '/radius', icon: ShieldCheck },
  { name: 'Network Sessions', path: '/sessions', icon: Activity },
  { name: 'Support Tickets', path: '/tickets', icon: Headphones },
  { name: 'Inventory', path: '/inventory', icon: Package },
  { name: 'Reports', path: '/reports', icon: BarChart3 },
  { name: 'Settings', path: '/settings', icon: Settings },
]

export default function Sidebar({ open, onClose }) {
  const { hasPermission } = useAuth()
  function canAccessItem(item) {
  const permission = routePermissions[item.path]

  return Boolean(
    permission && hasPermission(permission)
  )
}
  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64
          flex-col bg-slate-900 text-white
          transition-transform duration-200
          lg:translate-x-0
          ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex items-center justify-between
                        border-b border-slate-800 p-6">

          <div className="flex items-center gap-3">
            <Network size={30} className="text-blue-400" />

            <div>
              <h1 className="text-lg font-bold">
                NetOps ERP
              </h1>

              <p className="text-xs text-slate-400">
                ISP Management
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close sidebar"
            className="lg:hidden"
          >
            <X size={20} />
          </button>

        </div>

        <nav className="flex-1 overflow-y-auto p-3">

          <p className="px-3 py-4 text-xs font-semibold
                        tracking-wider text-slate-500">
            WORKSPACE
          </p>

          <div className="space-y-1">

{navigation.filter(canAccessItem).map(item => (
  <NavLink
    key={item.path}
    to={item.path}
    end={item.path === '/'}
    onClick={onClose}
    className={({ isActive }) =>
      `flex items-center gap-3 rounded-lg
      px-3 py-3 text-sm transition-colors
      ${
        isActive
          ? 'bg-blue-600 text-white'
          : 'text-slate-300 hover:bg-slate-800'
      }`
    }
  >
    <item.icon size={20} className="shrink-0" />
    <span>{item.name}</span>
  </NavLink>
))}

          </div>

        </nav>

        <div className="border-t border-slate-800 p-5">
          <p className="text-xs text-slate-400">
            NetOps ERP v1.0.0
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Development Environment
          </p>
        </div>

      </aside>
    </>
  )
}