import { ShieldAlert, ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function AccessDenied() {
  const { hasPermission } = useAuth()

  return (
    <div className="flex min-h-[65vh] items-center justify-center">

      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">

        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-50">

          <ShieldAlert
            size={40}
            className="text-red-500"
          />

        </div>

        <p className="mt-6 text-sm font-semibold text-red-500">
          ERROR 403
        </p>

        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          Access Denied
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-slate-500">
          Your account does not have permission to access
          this module. Please contact your system administrator
          if you require additional access.
        </p>

        {hasPermission('dashboard.view') && (
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-medium text-white hover:bg-blue-700"
          >
            <ArrowLeft size={17} />
            Return to Dashboard
          </Link>
        )}

      </div>

    </div>
  )
}