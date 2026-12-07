import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Menu, UserCircle } from 'lucide-react'

import Sidebar from '../components/Sidebar'
import AccountBar from '../components/AccountBar'

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="min-h-screen bg-slate-50">

      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="min-h-screen lg:ml-64">

        <header className="sticky top-0 z-20 flex h-16
                           items-center justify-between
                           border-b border-slate-200
                           bg-white px-5 lg:px-8">

          <div className="flex items-center gap-4">

            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg p-2 text-slate-600
                         hover:bg-slate-100 lg:hidden"
            >
              <Menu size={22} />
            </button>

            <span className="text-sm font-medium
                             text-slate-600">
              Management Workspace
            </span>

          </div>

          <div className="flex items-center gap-3">

            <UserCircle
              size={32}
              className="text-blue-600"
            />

            <div className="hidden sm:block">
              <p className="text-sm font-medium">
                Developer
              </p>

              <p className="text-xs text-slate-500">
                Local Environment
              </p>
            </div>

          </div>

        </header>

        <main className="p-5 lg:p-8">
          <>
  <AccountBar />
  <Outlet />
</>
        </main>

      </div>
    </div>
  )
}