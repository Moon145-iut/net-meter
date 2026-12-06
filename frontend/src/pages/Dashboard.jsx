import { useEffect, useState } from 'react'

import {
  Server,
  Database,
  Activity,
  Network,
  RefreshCw,
} from 'lucide-react'

import ServiceCard from '../components/ServiceCard'
import { getSystemHealth } from '../services/api'

export default function Dashboard() {
  const [health, setHealth] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [lastChecked, setLastChecked] = useState(null)
  const [refreshCount, setRefreshCount] = useState(0)

  useEffect(() => {
    let active = true

    async function loadHealth() {
      setLoading(true)
      setError('')

      try {
        const data = await getSystemHealth()

        if (active) {
          setHealth(data)
          setLastChecked(new Date())
        }
      } catch {
        if (active) {
          setHealth(null)
          setError(
            'Unable to connect to Laravel. ' +
            'Check whether the backend server is running.'
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadHealth()

    return () => {
      active = false
    }
  }, [refreshCount])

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
      description: 'Cache and background queues',
      icon: Activity,
    },
    {
      name: 'Python Service',
      status: 'pending',
      description: 'Automation and reconciliation',
      icon: Network,
    },
  ]

  return (
    <div className="space-y-8">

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
          disabled={loading}
          onClick={() => setRefreshCount(count => count + 1)}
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
        <div role="alert"
             className="rounded-lg border border-red-200
                        bg-red-50 p-4 text-sm text-red-700">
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
          Latest service status from the backend.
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

    </div>
  )
}