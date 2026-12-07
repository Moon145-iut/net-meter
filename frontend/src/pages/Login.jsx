import { useState } from 'react'
import { Navigate } from 'react-router-dom'

import {
  Network,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  LoaderCircle,
  AlertCircle,
} from 'lucide-react'

import { useAuth } from '../context/AuthContext'

export default function Login() {
  const {
    login,
    loading,
    isAuthenticated,
    sessionError,
  } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()

    setSubmitting(true)
    setError('')

    try {
      await login(email.trim(), password)

    } catch (error) {
      const status = error.response?.status

      if (status === 401) {
        setError('Invalid email or password.')
      } else if (status === 419) {
        setError('Security session expired. Please try again.')
      } else if (status === 429) {
        setError('Too many login attempts. Try again later.')
      } else if (status === 422) {
        setError('Please provide a valid email and password.')
      } else {
        setError('Unable to connect to the authentication server.')
      }

    } finally {
      setPassword('')
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <LoaderCircle
          size={36}
          className="animate-spin text-blue-600"
        />
      </div>
    )
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">

      <div className="w-full max-w-md">

        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xl">

          {/* Application branding */}

          <div className="text-center">

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 shadow-lg">
              <Network size={32} className="text-white" />
            </div>

            <h1 className="mt-5 text-2xl font-bold text-slate-900">
              NetOps ERP
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              ISP Operations Management
            </p>

          </div>

          {/* Login heading */}

          <div className="mt-8 border-t border-slate-100 pt-6">

            <h2 className="text-xl font-semibold text-slate-900">
              Welcome back
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Sign in to access your workspace.
            </p>

          </div>

          {/* Error message */}

          {(error || sessionError) && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              <AlertCircle size={18} className="shrink-0" />

              <span>{error || sessionError}</span>
            </div>
          )}

          {/* Login form */}

          <form
            onSubmit={handleSubmit}
            className="mt-6 space-y-5"
          >

            <div>
              <label
                htmlFor="email"
                className="text-sm font-medium text-slate-700"
              >
                Email address
              </label>

              <div className="mt-2 flex items-center gap-3 rounded-lg border border-slate-300 px-3 focus-within:border-blue-500">

                <Mail size={18} className="text-slate-400" />

                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="admin@netops.local"
                  value={email}
                  maxLength={255}
                  onChange={event =>
                    setEmail(event.target.value)
                  }
                  required
                  className="w-full bg-transparent py-3 text-sm text-slate-900 outline-none"
                />

              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="text-sm font-medium text-slate-700"
              >
                Password
              </label>

              <div className="mt-2 flex items-center gap-3 rounded-lg border border-slate-300 px-3 focus-within:border-blue-500">

                <Lock size={18} className="text-slate-400" />

                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={event =>
                    setPassword(event.target.value)
                  }
                  required
                  maxLength={255}
                  className="min-w-0 flex-1 bg-transparent py-3 text-sm text-slate-900 outline-none"
                />

                <button
                  type="button"
                  aria-label={
                    showPassword ? 'Hide password' : 'Show password'
                  }
                  onClick={() =>
                    setShowPassword(value => !value)
                  }
                  className="text-slate-400 hover:text-slate-700"
                >
                  {showPassword
                    ? <EyeOff size={18} />
                    : <Eye size={18} />}
                </button>

              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >

              {submitting && (
                <LoaderCircle
                  size={18}
                  className="animate-spin"
                />
              )}

              {submitting ? 'Signing in...' : 'Sign In'}

            </button>

          </form>

          <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-400">
            <ShieldCheck size={16} />
            Secure employee access
          </div>

        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          NetOps ERP — Enterprise ISP Management
        </p>

      </div>

    </div>
  )
}