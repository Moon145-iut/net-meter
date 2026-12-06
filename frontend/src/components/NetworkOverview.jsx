import { useEffect, useState } from 'react'

import {
  Users,
  Layers,
  Wifi,
  Activity,
  ArrowDown,
  ArrowUp,
  RefreshCw,
  Database,
  AlertCircle,
  LoaderCircle,
  ArrowRight,
} from 'lucide-react'

import { Link } from 'react-router-dom'

import {
  getRadiusAccounts,
  getRadiusGroups,
  getRadiusSessions,
  getRadiusStatistics,
  getRadiusHealth,
} from '../services/radius'


function formatBytes(bytes) {
  const value = Number(bytes ?? 0)

  if (value >= 1e12) {
    return `${(value / 1e12).toFixed(2)} TB`
  }

  if (value >= 1e9) {
    return `${(value / 1e9).toFixed(2)} GB`
  }

  if (value >= 1e6) {
    return `${(value / 1e6).toFixed(2)} MB`
  }

  if (value >= 1e3) {
    return `${(value / 1e3).toFixed(2)} KB`
  }

  return `${value} B`
}


function formatDuration(seconds) {
  const total = Number(seconds ?? 0)

  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const remaining = total % 60

  return [
    hours ? `${hours}h` : '',
    minutes ? `${minutes}m` : '',
    remaining ? `${remaining}s` : '',
  ].filter(Boolean).join(' ') || '0s'
}


function validateResponse(response, validator) {
  if (!validator(response)) {
    throw new Error('Invalid API response')
  }

  return response
}


function MetricCard({
  title,
  value,
  description,
  icon: Icon,
  to,
}) {
  return (
    <Link
      to={to}
      className="block rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
    >

      <div className="flex items-center justify-between">

        <p className="text-sm font-medium text-slate-500">
          {title}
        </p>

        <div className="rounded-lg bg-blue-50 p-2">
          <Icon size={20} className="text-blue-600" />
        </div>

      </div>

      <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
        {value}
      </p>

      <p className="mt-2 text-xs text-slate-400">
        {description}
      </p>

      <div className="mt-4 flex items-center gap-1 text-xs font-medium text-blue-600">
        View details
        <ArrowRight size={13} />
      </div>

    </Link>
  )
}


function PackageDistribution({ groups }) {

  const totalAssignments = groups.reduce(
    (sum, group) =>
      sum + Number(group.subscriber_count ?? 0),
    0
  )

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

      <div className="flex items-center justify-between">

        <h3 className="text-lg font-semibold text-slate-900">
          Package Distribution
        </h3>

        <Link
          to="/plans"
          className="text-xs font-medium text-blue-600"
        >
          View plans
        </Link>

      </div>

      <p className="mt-1 text-sm text-slate-500">
        Subscriber assignments across network packages.
      </p>

      <div className="mt-6 space-y-5">

        {groups.length === 0 && (
          <p className="text-sm text-slate-400">
            No network packages found.
          </p>
        )}

        {groups.map(group => {

          const count = Number(
            group.subscriber_count ?? 0
          )

          const percentage = totalAssignments > 0
            ? (count / totalAssignments) * 100
            : 0

          return (
            <div key={group.group_name}>

              <div className="mb-2 flex items-center justify-between text-sm">

                <span className="font-medium text-slate-700">
                  {group.display_name}
                </span>

                <span className="text-slate-500">
                  {count} assigned
                </span>

              </div>

              <div className="h-3 overflow-hidden rounded-full bg-slate-100">

                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{
                    width: `${percentage}%`,
                  }}
                />

              </div>

              <p className="mt-1 text-right text-xs text-slate-400">
                {percentage.toFixed(1)}%
              </p>

            </div>
          )
        })}

      </div>

      <div className="mt-6 border-t border-slate-100 pt-4">

        <p className="text-sm text-slate-500">
          Total package assignments
        </p>

        <p className="mt-1 text-xl font-bold text-slate-900">
          {totalAssignments}
        </p>

      </div>

    </section>
  )
}


function TrafficOverview({ statistics }) {

  const upload = Number(
    statistics.upload_bytes ?? 0
  )

  const download = Number(
    statistics.download_bytes ?? 0
  )

  const total = upload + download

  const downloadPercentage = total > 0
    ? (download / total) * 100
    : 0

  const uploadPercentage = total > 0
    ? (upload / total) * 100
    : 0

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

      <div className="flex items-center justify-between">

        <h3 className="text-lg font-semibold text-slate-900">
          Network Traffic
        </h3>

        <Link
          to="/sessions"
          className="text-xs font-medium text-blue-600"
        >
          View sessions
        </Link>

      </div>

      <p className="mt-1 text-sm text-slate-500">
        All-time recorded subscriber data consumption.
      </p>

      <p className="mt-6 text-4xl font-bold tracking-tight text-slate-900">
        {formatBytes(total)}
      </p>

      <p className="mt-1 text-xs text-slate-400">
        Total network traffic
      </p>

      <div className="mt-6 flex h-5 overflow-hidden rounded-full bg-slate-100">

        <div
          className="bg-blue-600"
          style={{
            width: `${downloadPercentage}%`,
          }}
        />

        <div
          className="bg-emerald-500"
          style={{
            width: `${uploadPercentage}%`,
          }}
        />

      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">

        <div className="rounded-lg bg-blue-50 p-4">

          <p className="flex items-center gap-2 text-sm text-blue-700">

            <ArrowDown size={16} />

            Download

          </p>

          <p className="mt-2 text-xl font-bold text-slate-900">
            {formatBytes(download)}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            {downloadPercentage.toFixed(1)}%
          </p>

        </div>

        <div className="rounded-lg bg-emerald-50 p-4">

          <p className="flex items-center gap-2 text-sm text-emerald-700">

            <ArrowUp size={16} />

            Upload

          </p>

          <p className="mt-2 text-xl font-bold text-slate-900">
            {formatBytes(upload)}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            {uploadPercentage.toFixed(1)}%
          </p>

        </div>

      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4">

        <div>

          <p className="text-xs text-slate-500">
            Completed sessions
          </p>

          <p className="mt-1 text-xl font-bold text-slate-900">
            {statistics.completed_sessions}
          </p>

        </div>

        <div>

          <p className="text-xs text-slate-500">
            Subscribers with sessions
          </p>

          <p className="mt-1 text-xl font-bold text-slate-900">
            {statistics.unique_subscribers}
          </p>

        </div>

      </div>

    </section>
  )
}


function RecentActivity({ sessions }) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

      <div className="flex items-center justify-between border-b border-slate-200 p-5">

        <div>

          <h3 className="text-lg font-semibold text-slate-900">
            Recent Network Activity
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            Latest recorded subscriber sessions.
          </p>

        </div>

        <Link
          to="/sessions"
          className="flex items-center gap-1 text-xs font-medium text-blue-600"
        >
          View all
          <ArrowRight size={15} />
        </Link>

      </div>

      {sessions.length === 0 ? (

        <p className="p-10 text-center text-sm text-slate-400">
          No recorded network activity.
        </p>

      ) : (

        <div className="overflow-x-auto">

          <table className="w-full whitespace-nowrap text-left text-sm">

            <thead className="bg-slate-50 text-xs uppercase text-slate-500">

              <tr>
                <th className="px-5 py-4">Subscriber</th>
                <th className="px-5 py-4">IP Address</th>
                <th className="px-5 py-4">Duration</th>
                <th className="px-5 py-4">Total Usage</th>
                <th className="px-5 py-4">Status</th>
              </tr>

            </thead>

            <tbody className="divide-y divide-slate-100">

              {sessions.map(session => (

                <tr
                  key={session.id}
                  className="hover:bg-slate-50"
                >

                  <td className="px-5 py-4">

                    <p className="font-medium text-slate-800">
                      {session.username}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      {session.started_at || '—'}
                    </p>

                  </td>

                  <td className="px-5 py-4 font-mono text-xs">
                    {session.ip_address || '—'}
                  </td>

                  <td className="px-5 py-4">
                    {formatDuration(session.duration_seconds)}
                  </td>

                  <td className="px-5 py-4 font-medium">
                    {formatBytes(session.total_bytes)}
                  </td>

                  <td className="px-5 py-4">

                    <span className={
                      session.status === 'active'
                        ? 'rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700'
                        : 'rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600'
                    }>

                      {session.status === 'active'
                        ? 'Recorded Active'
                        : 'Completed'}

                    </span>

                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

      )}

    </section>
  )
}


export default function NetworkOverview() {

  const [overview, setOverview] = useState({
    accounts: null,
    groups: null,
    statistics: null,
    sessions: null,
    health: null,
  })

  const [failedServices, setFailedServices] = useState([])
  const [loading, setLoading] = useState(true)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [refreshCount, setRefreshCount] = useState(0)


  useEffect(() => {

    let active = true

    async function loadOverview() {

      const results = await Promise.allSettled([

        getRadiusAccounts({ per_page: 1 })
          .then(response => validateResponse(
            response,
            data => Number.isFinite(data?.total)
          )),

        getRadiusGroups()
          .then(response => validateResponse(
            response,
            data => Array.isArray(data?.data)
          )),

        getRadiusStatistics()
          .then(response => validateResponse(
            response,
            data => Number.isFinite(
              data?.data?.total_sessions
            )
          )),

        getRadiusSessions({ per_page: 5 })
          .then(response => validateResponse(
            response,
            data => Array.isArray(data?.data)
          )),

        getRadiusHealth()
          .then(response => validateResponse(
            response,
            data => typeof data?.status === 'string'
          )),

      ])

      if (!active) return

      const keys = [
        'accounts',
        'groups',
        'statistics',
        'sessions',
        'health',
      ]

      const nextOverview = {}
      const failures = []

      results.forEach((result, index) => {

        const key = keys[index]

        if (result.status === 'fulfilled') {

          nextOverview[key] = result.value

        } else {

          nextOverview[key] = null
          failures.push(key)

        }

      })

      setOverview(nextOverview)
      setFailedServices(failures)

      if (failures.length < keys.length) {
        setLastUpdated(new Date())
      }

      setLoading(false)
    }

    loadOverview()

    return () => {
      active = false
    }

  }, [refreshCount])


  function refreshOverview() {

    setLoading(true)
    setFailedServices([])
    setRefreshCount(count => count + 1)

  }


  const accounts = overview.accounts
  const groups = overview.groups?.data
  const statistics = overview.statistics?.data
  const sessions = overview.sessions?.data
  const health = overview.health


  const healthStatus = loading
    ? 'Checking'
    : health?.status === 'healthy'
      ? 'Connected'
      : health
        ? 'Degraded'
        : 'Unavailable'


  return (

    <div className="space-y-6">

      <section className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Network Management
          </p>

          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            Network Overview
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Monitor subscriber activity and network usage.
          </p>

          {lastUpdated && (
            <p className="mt-2 text-xs text-slate-400">
              Last refreshed: {lastUpdated.toLocaleTimeString()}
            </p>
          )}

        </div>

        <button
          type="button"
          onClick={refreshOverview}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >

          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />

          Refresh Analytics

        </button>

      </section>


      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <MetricCard
          title="Subscriber Accounts"
          value={loading ? '—' : accounts?.total ?? '—'}
          description="Registered RADIUS accounts"
          icon={Users}
          to="/radius"
        />

        <MetricCard
          title="Network Packages"
          value={loading ? '—' : groups?.length ?? '—'}
          description="Configured RADIUS policy groups"
          icon={Layers}
          to="/plans"
        />

        <MetricCard
          title="Recorded Active Sessions"
          value={loading ? '—' : statistics?.active_sessions ?? '—'}
          description="Sessions without a stop record"
          icon={Wifi}
          to="/sessions"
        />

        <MetricCard
          title="Total Network Usage"
          value={
            loading || !statistics
              ? '—'
              : formatBytes(statistics.total_bytes)
          }
          description="Cumulative recorded consumption"
          icon={Activity}
          to="/sessions"
        />

      </section>


      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

        <div className="flex items-center gap-3">

          <div className="rounded-lg bg-slate-100 p-3">

            <Database size={22} className="text-slate-600" />

          </div>

          <div>

            <p className="font-medium text-slate-900">
              RADIUS Database
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Network authentication and accounting storage
            </p>

          </div>

        </div>

        <span className={
          healthStatus === 'Connected'
            ? 'rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700'
            : 'rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700'
        }>

          {healthStatus}

        </span>

      </section>


      {!loading && failedServices.length > 0 && (

        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4"
        >

          <AlertCircle
            size={20}
            className="shrink-0 text-amber-600"
          />

          <div>

            <p className="text-sm font-medium text-amber-800">
              Some network data is unavailable.
            </p>

            <p className="mt-1 text-xs text-amber-700">
              Failed sources: {failedServices.join(', ')}.
              Other available metrics are still displayed.
            </p>

          </div>

        </div>

      )}


      {loading && (

        <div
          role="status"
          className="flex items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white py-12"
        >

          <LoaderCircle
            size={24}
            className="animate-spin text-blue-600"
          />

          <p className="text-sm text-slate-500">
            Loading network analytics...
          </p>

        </div>

      )}


      {!loading && (

        <>

          <div className="grid gap-5 xl:grid-cols-2">

            {groups && (
              <PackageDistribution groups={groups} />
            )}

            {statistics && (
              <TrafficOverview statistics={statistics} />
            )}

          </div>

          {sessions && (
            <RecentActivity sessions={sessions} />
          )}

        </>

      )}

      <p className="text-xs text-slate-400">
        Recorded active sessions may include stale accounting
        records and do not guarantee current subscriber connectivity.
      </p>

    </div>
  )
}