import { useState } from 'react'

import {
  LogOut,
  ShieldCheck,
  LoaderCircle,
} from 'lucide-react'

import { useAuth } from '../context/AuthContext'

export default function AccountBar() {
  const { user, logout } = useAuth()

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleLogout() {
    setSubmitting(true)
    setError('')

    try {
      await logout()

    } catch {
      setError('Logout failed. Please try again.')

    } finally {
      setSubmitting(false)
    }
  }

  if (!user) return null

  const roles = (user.roles ?? [])
    .map(role => role.replace(/_/g, ' '))
    .join(', ')

  return (
    <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div className="flex items-center gap-3">

          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700">
            {user.name?.charAt(0).toUpperCase()}
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-900">
              {user.name}
            </p>

            <p className="mt-1 flex items-center gap-1 text-xs capitalize text-slate-500">
              <ShieldCheck size={13} />
              {roles || 'No assigned role'}
            </p>
          </div>

        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={submitting}
          className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
        >

          {submitting
            ? <LoaderCircle size={16} className="animate-spin" />
            : <LogOut size={16} />}

          Logout

        </button>

      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      )}

    </div>
  )
}