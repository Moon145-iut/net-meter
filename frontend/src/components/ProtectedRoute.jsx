import { Navigate, Outlet } from 'react-router-dom'

import {
  LoaderCircle,
  AlertCircle,
} from 'lucide-react'

import { useAuth } from '../context/AuthContext'

export default function ProtectedRoute() {
  const {
    loading,
    isAuthenticated,
    sessionError,
  } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-100">

        <LoaderCircle
          size={36}
          className="animate-spin text-blue-600"
        />

        <p className="text-sm text-slate-500">
          Verifying your session...
        </p>

      </div>
    )
  }

  if (sessionError && !isAuthenticated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-100 p-6">

        <AlertCircle size={36} className="text-red-500" />

        <p className="text-sm text-slate-600">
          {sessionError}
        </p>

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-lg bg-blue-600 px-5 py-2 text-white"
        >
          Try Again
        </button>

      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}