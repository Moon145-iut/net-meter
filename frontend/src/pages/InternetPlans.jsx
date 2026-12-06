import { useEffect, useState } from 'react'

import {
  Wifi,
  Users,
  ArrowDown,
  ArrowUp,
  Clock,
  Activity,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  Layers,
} from 'lucide-react'

import { getRadiusGroups } from '../services/radius'


function toMbps(value) {
  if (!value) return null

  const match = String(value).match(
    /^(\d+(?:\.\d+)?)([kKmM]?)$/
  )

  if (!match) return null

  const amount = Number(match[1])
  const unit = match[2].toUpperCase()

  if (unit === 'M') return amount
  if (unit === 'K') return amount / 1000

  return amount / 1000000
}


function parseRateLimit(rateLimit) {
  const [upload, download = upload] =
    (rateLimit ?? '').trim().split(/\s+/)[0].split('/')

  return {
    upload: toMbps(upload),
    download: toMbps(download),
  }
}


function formatSpeed(speed) {
  if (speed === null) return 'Not configured'
  if (speed === 0) return 'Unlimited'

  return `${speed} Mbps`
}


function formatDuration(seconds) {
  if (seconds == null) return 'Not configured'

  if (seconds >= 3600 && seconds % 3600 === 0) {
    return `${seconds / 3600} hours`
  }

  if (seconds >= 60 && seconds % 60 === 0) {
    return `${seconds / 60} min`
  }

  return `${seconds} sec`
}


function SummaryCard({ title, value, icon: Icon }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {title}
        </p>

        <div className="rounded-lg bg-blue-50 p-2">
          <Icon size={20} className="text-blue-600" />
        </div>
      </div>

      <p className="mt-4 text-3xl font-bold text-slate-900">
        {value}
      </p>

    </div>
  )
}


function PolicyCard({ group }) {
  const [expanded, setExpanded] = useState(false)

  const { upload, download } = parseRateLimit(
    group.rate_limit
  )

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

      <div className="flex items-center justify-between">

        <div className="rounded-xl bg-blue-50 p-3">
          <Wifi size={25} className="text-blue-600" />
        </div>

        <span className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
          <Users size={14} />
          {group.subscriber_count} assigned
        </span>

      </div>

      <h2 className="mt-5 text-xl font-bold text-slate-900">
        {group.display_name}
      </h2>

      <p className="mt-1 font-mono text-xs text-slate-400">
        {group.group_name}
      </p>

      <p className="mt-5 text-3xl font-bold text-slate-900">
        {formatSpeed(download)}
      </p>

      <div className="mt-5 grid grid-cols-2 gap-3">

        <div className="rounded-lg bg-blue-50 p-4">
          <ArrowDown size={18} className="text-blue-600" />

          <p className="mt-2 text-xs text-slate-500">
            Download
          </p>

          <p className="font-semibold text-slate-900">
            {formatSpeed(download)}
          </p>
        </div>

        <div className="rounded-lg bg-emerald-50 p-4">
          <ArrowUp size={18} className="text-emerald-600" />

          <p className="mt-2 text-xs text-slate-500">
            Upload
          </p>

          <p className="font-semibold text-slate-900">
            {formatSpeed(upload)}
          </p>
        </div>

      </div>

      <div className="mt-5 space-y-4 border-t border-slate-100 pt-5">

        <div className="flex justify-between gap-3 text-sm">

          <span className="flex items-center gap-2 text-slate-500">
            <Clock size={16} />
            Session timeout
          </span>

          <span className="font-medium">
            {formatDuration(group.session_timeout_seconds)}
          </span>

        </div>

        <div className="flex justify-between gap-3 text-sm">

          <span className="flex items-center gap-2 text-slate-500">
            <Activity size={16} />
            Accounting interval
          </span>

          <span className="font-medium">
            {formatDuration(group.accounting_interval_seconds)}
          </span>

        </div>

      </div>

      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded(value => !value)}
        className="mt-6 w-full rounded-lg border border-slate-200 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50"
      >
        {expanded
          ? 'Hide policy attributes'
          : 'View policy attributes'}
      </button>

      {expanded && (
        <div className="mt-4 space-y-3 rounded-lg bg-slate-50 p-4">

          {(group.attributes ?? []).map((item, index) => (
            <div
              key={`${item.attribute}-${index}`}
              className="flex flex-wrap justify-between gap-2 text-xs"
            >
              <span className="text-slate-500">
                {item.attribute}
              </span>

              <span className="font-mono font-medium">
                {item.operator} {item.value}
              </span>
            </div>
          ))}

        </div>
      )}

    </article>
  )
}


export default function InternetPlans() {

  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshCount, setRefreshCount] = useState(0)

  useEffect(() => {
    let active = true

    async function loadGroups() {
      try {
        const response = await getRadiusGroups()

        if (!Array.isArray(response?.data)) {
          throw new Error('Invalid API response')
        }

        if (!active) return

        setGroups(response.data)
        setError('')

      } catch {
        if (!active) return

        setGroups([])
        setError('Unable to retrieve network packages. Please check the Laravel backend.')

      } finally {
        if (active) setLoading(false)
      }
    }

    loadGroups()

    return () => {
      active = false
    }

  }, [refreshCount])


  function refresh() {
    setLoading(true)
    setError('')
    setRefreshCount(count => count + 1)
  }


  const sortedGroups = [...groups].sort((a, b) => {

    const speedA = parseRateLimit(a.rate_limit).download
    const speedB = parseRateLimit(b.rate_limit).download

    const rankA = speedA === null || speedA === 0
      ? Infinity
      : speedA

    const rankB = speedB === null || speedB === 0
      ? Infinity
      : speedB

    if (rankA === rankB) {
      return a.group_name.localeCompare(b.group_name)
    }

    return rankA - rankB
  })


  const totalAssignments = groups.reduce(
    (total, group) =>
      total + Number(group.subscriber_count ?? 0),
    0
  )


  return (
    <div className="space-y-6">

      {/* Page heading */}

      <section className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Network Management
          </p>

          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Internet Plans
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Monitor network package policies and subscriber assignments.
          </p>

        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />

          Refresh
        </button>

      </section>


      {/* Summary cards */}

      <section className="grid gap-4 sm:grid-cols-3">

        <SummaryCard
          title="Network Packages"
          value={loading || error ? '—' : groups.length}
          icon={Layers}
        />

        <SummaryCard
          title="Package Assignments"
          value={loading || error ? '—' : totalAssignments}
          icon={Users}
        />

        <SummaryCard
          title="Bandwidth Policies"
          value={
            loading || error
              ? '—'
              : groups.filter(group => group.rate_limit).length
          }
          icon={Wifi}
        />

      </section>


      {/* Loading state */}

      {loading && (
        <div
          role="status"
          className="flex flex-col items-center gap-3 py-20"
        >
          <LoaderCircle
            size={32}
            className="animate-spin text-blue-600"
          />

          <p className="text-sm text-slate-500">
            Loading network packages...
          </p>
        </div>
      )}


      {/* Error state */}

      {!loading && error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-600"
        >
          <AlertCircle className="mb-3" />

          <p>{error}</p>

          <button
            type="button"
            onClick={refresh}
            className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm text-white"
          >
            Try Again
          </button>
        </div>
      )}


      {/* Empty state */}

      {!loading && !error && groups.length === 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Wifi
            size={40}
            className="mx-auto mb-4 text-slate-300"
          />

          <p className="font-medium text-slate-700">
            No network packages found.
          </p>
        </div>
      )}


      {/* Internet package cards */}

      {!loading && !error && groups.length > 0 && (
        <section className="grid gap-5 md:grid-cols-2 2xl:grid-cols-4">

          {sortedGroups.map(group => (
            <PolicyCard
              key={group.group_name}
              group={group}
            />
          ))}

        </section>
      )}

    </div>
  )
}