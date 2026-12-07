import { useEffect, useState } from 'react'

import {
  Server,
  Database,
  Activity,
  Network,
  RefreshCw,
} from 'lucide-react'

import ServiceCard from '../components/ServiceCard'
import NetworkOverview from '../components/NetworkOverview'
import { useAuth } from '../context/AuthContext'


import {
  getSystemHealth,
  getAutomationHealth,
} from '../services/api'

export default function Dashboard() {
  const [health, setHealth] = useState(null)
  const [automation, setAutomation] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastChecked, setLastChecked] = useState(null)
  const [refreshCount, setRefreshCount] = useState(0)

  const { hasPermission } = useAuth()

const canViewNetworkOverview =
  hasPermission('radius.view') &&
  hasPermission('plans.view') &&
  hasPermission('sessions.view')

  useEffect(() => {
    let active = true

    async function loadHealth() {
      const results = await Promise.allSettled([
        getSystemHealth(),
        getAutomationHealth(),
      ])

      if (!active) return

      const [backendResult, automationResult] = results
      const errors = []

      if (backendResult.status === 'fulfilled') {
        setHealth(backendResult.value)
      } else {
        setHealth(null)
        errors.push('Laravel backend is unavailable.')
      }

      if (automationResult.status === 'fulfilled') {
        setAutomation(automationResult.value)
      } else {
        setAutomation(null)
        errors.push('Python automation is unavailable.')
      }

      setError(errors.join(' '))
      setLastChecked(new Date())
      setLoading(false)
    }

    loadHealth()

    return () => {
      active = false
    }
  }, [refreshCount])

  function refreshServices() {
    setLoading(true)
    setError('')
    setRefreshCount(count => count + 1)
  }

  const services = [
    {
      name: 'Laravel Backend',
      status: loading
        ? 'checking'
        : health?.status ?? 'offline',
      description: 'Core ERP REST API',
      icon: Server,
    },
    {
      name: 'MariaDB Database',
      status: loading
        ? 'checking'
        : health?.services?.database ?? 'unknown',
      description: 'Business data storage',
      icon: Database,
    },
    {
      name: 'Redis Cache',
      status: loading
        ? 'checking'
        : health?.services?.redis ?? 'unknown',
      description: 'Caching and background queues',
      icon: Activity,
    },
    {
      name: 'Python Service',
      status: loading
        ? 'checking'
        : automation?.status ?? 'offline',
      description: 'Automation and reconciliation',
      icon: Network,
    },
  ]

return (
  <div className="space-y-6">

    {canViewNetworkOverview && <NetworkOverview />}

      <section className="flex flex-wrap items-center
                          justify-between gap-4">

        <div>
          <p className="text-sm font-medium text-blue-600">
            NETOPS ERP
          </p>

          <h1 className="mt-2 text-3xl font-bold
                         tracking-tight text-slate-900">
            System Overview
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Monitor application services and infrastructure.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={refreshServices}
          className="flex items-center gap-2 rounded-lg
                     bg-blue-600 px-4 py-3 text-sm
                     font-medium text-white
                     hover:bg-blue-700
                     disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />

          {loading ? 'Checking...' : 'Refresh Status'}
        </button>

      </section>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200
                     bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <section className="grid grid-cols-1 gap-5
                          sm:grid-cols-2 xl:grid-cols-4">

        {services.map(service => (
          <ServiceCard
            key={service.name}
            {...service}
          />
        ))}

      </section>

      <section className="rounded-xl border border-slate-200
                          bg-white p-6 shadow-sm">

        <h2 className="text-lg font-semibold">
          Infrastructure Overview
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Latest service status from Laravel and FastAPI.
        </p>

        <div className="mt-6 divide-y divide-slate-100">

          {services.map(service => (
            <div
              key={service.name}
              className="flex items-center
                         justify-between gap-4 py-4"
            >
              <div>
                <p className="text-sm font-medium">
                  {service.name}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  {service.description}
                </p>
              </div>

              <span className="text-sm capitalize
                               text-slate-600">
                {service.status}
              </span>
            </div>
          ))}

        </div>

        <p className="mt-5 text-xs text-slate-400">
          Last checked: {
            lastChecked
              ? lastChecked.toLocaleString()
              : 'Not checked yet'
          }
        </p>

      </section>

      <section className="rounded-xl border border-slate-200
                          bg-white p-6 shadow-sm">

        <h2 className="text-lg font-semibold">
          Python Automation Connections
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">

          <div className="rounded-lg bg-slate-50 p-4">
            <p className="text-sm text-slate-500">
              Database connection
            </p>

            <p className="mt-2 font-semibold capitalize">
              {loading
                ? 'checking'
                : automation?.services?.database ?? 'unknown'}
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 p-4">
            <p className="text-sm text-slate-500">
              Redis connection
            </p>

            <p className="mt-2 font-semibold capitalize">
              {loading
                ? 'checking'
                : automation?.services?.redis ?? 'unknown'}
            </p>
          </div>

        </div>

      </section>

    </div>
  )
}