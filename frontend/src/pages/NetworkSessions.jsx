import { useEffect, useState } from 'react'

import {
  Activity,
  Wifi,
  ArrowDown,
  ArrowUp,
  RefreshCw,
  Search,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  AlertCircle,
} from 'lucide-react'

import {
  getRadiusSessions,
  getRadiusStatistics,
} from '../services/radius'


function formatBytes(bytes) {
  const value = Number(bytes ?? 0)

  if (value === 0) return '0 B'
  if (value >= 1000000000) {
    return `${(value / 1000000000).toFixed(2)} GB`
  }

  if (value >= 1000000) {
    return `${(value / 1000000).toFixed(2)} MB`
  }

  if (value >= 1000) {
    return `${(value / 1000).toFixed(2)} KB`
  }

  return `${value} B`
}


function formatDuration(seconds) {
  const total = Math.max(
    0,
    Math.floor(Number(seconds ?? 0))
  )

  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const remaining = total % 60

  return [
    hours ? `${hours}h` : '',
    minutes ? `${minutes}m` : '',
    remaining ? `${remaining}s` : '',
  ].filter(Boolean).join(' ') || '0s'
}


function formatDate(value) {
  if (!value) return '—'

  // Preserve the timestamp returned by MariaDB.
  return String(value).replace('T', ' ')
}


function StatCard({
  title,
  value,
  description,
  icon: Icon,
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

      <div className="flex items-center justify-between">

        <p className="text-sm font-medium text-slate-500">
          {title}
        </p>

        <div className="rounded-lg bg-blue-50 p-2">
          <Icon size={20} className="text-blue-600" />
        </div>

      </div>

      <p className="mt-4 text-3xl font-bold text-slate-900">
        {value}
      </p>

      <p className="mt-2 text-xs text-slate-400">
        {description}
      </p>

    </div>
  )
}


function TrafficDistribution({ statistics }) {
  const upload = Number(statistics.upload_bytes ?? 0)
  const download = Number(statistics.download_bytes ?? 0)
  const total = upload + download

  const downloadPercentage =
    total > 0 ? (download / total) * 100 : 0

  const uploadPercentage =
    total > 0 ? (upload / total) * 100 : 0

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

      <h2 className="text-lg font-semibold text-slate-900">
        Network Traffic Distribution
      </h2>

      <p className="mt-1 text-sm text-slate-500">
        Cumulative upload and download usage across all sessions.
      </p>

      <div className="mt-5 text-3xl font-bold text-slate-900">
        {formatBytes(total)}
      </div>

      <p className="mt-1 text-xs text-slate-400">
        Total recorded network traffic
      </p>

      <div className="mt-5 flex h-5 overflow-hidden rounded-full bg-slate-100">

        <div
          className="bg-blue-600"
          style={{ width: `${downloadPercentage}%` }}
        />

        <div
          className="bg-emerald-500"
          style={{ width: `${uploadPercentage}%` }}
        />

      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">

        <div className="rounded-lg bg-blue-50 p-4">

          <p className="flex items-center gap-2 text-sm text-blue-700">
            <ArrowDown size={16} />
            Download
          </p>

          <p className="mt-2 text-xl font-bold text-slate-900">
            {formatBytes(download)}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            {downloadPercentage.toFixed(1)}% of total traffic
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
            {uploadPercentage.toFixed(1)}% of total traffic
          </p>

        </div>

      </div>

    </section>
  )
}


export default function NetworkSessions() {

  const [sessions, setSessions] = useState([])
  const [statistics, setStatistics] = useState(null)

  const [searchInput, setSearchInput] = useState('')
  const [username, setUsername] = useState('')
  const [status, setStatus] = useState('all')

  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(15)

  const [pagination, setPagination] = useState({
    total: 0,
    last_page: 1,
    from: null,
    to: null,
  })

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [statsError, setStatsError] = useState('')
  const [statsLoading, setStatsLoading] = useState(true)

  const [refreshCount, setRefreshCount] = useState(0)


  // Load paginated network sessions.
  useEffect(() => {

    const controller = new AbortController()
    let active = true

    async function loadSessions() {

      try {

        const params = {
          page,
          per_page: perPage,
        }

        if (username) {
          params.username = username
        }

        if (status !== 'all') {
          params.status = status
        }

        const response = await getRadiusSessions(
          params,
          controller.signal
        )

        if (!Array.isArray(response?.data)) {
          throw new Error('Invalid sessions response')
        }

        if (!active) return

        setSessions(response.data)

        setPagination({
          total: response.total,
          last_page: response.last_page,
          from: response.from,
          to: response.to,
        })

        setError('')

      } catch {

        if (!active || controller.signal.aborted) {
          return
        }

        setSessions([])
        setError('Unable to retrieve network sessions.')

      } finally {

        if (active) setLoading(false)

      }
    }

    loadSessions()

    return () => {
      active = false
      controller.abort()
    }

  }, [username, status, page, perPage, refreshCount])


  // Load global network statistics independently.
  useEffect(() => {

    let active = true

    async function loadStatistics() {

      try {

        const response = await getRadiusStatistics()

        if (!response?.data ||
            typeof response.data.total_sessions !== 'number') {
          throw new Error('Invalid statistics response')
        }

        if (!active) return

        setStatistics(response.data)
        setStatsError('')

      } catch {

        if (!active) return

        setStatistics(null)
        setStatsError('Unable to retrieve network statistics.')

      } finally {

        if (active) setStatsLoading(false)

      }
    }

    loadStatistics()

    return () => {
      active = false
    }

  }, [refreshCount])


  function refresh() {
    setLoading(true)
    setStatsLoading(true)
    setError('')
    setStatsError('')
    setRefreshCount(count => count + 1)
  }


  function handleSearch(event) {
    event.preventDefault()

    setLoading(true)
    setError('')
    setPage(1)
    setUsername(searchInput.trim())
    setRefreshCount(count => count + 1)
    setStatsLoading(true)
  }


  function clearSearch() {
    setLoading(true)
    setError('')
    setSearchInput('')
    setUsername('')
    setPage(1)
    setRefreshCount(count => count + 1)
    setStatsLoading(true)
  }


  function changeStatus(event) {
    setLoading(true)
    setError('')
    setPage(1)
    setStatus(event.target.value)
  }


  function changePageSize(event) {
    setLoading(true)
    setError('')
    setPage(1)
    setPerPage(Number(event.target.value))
  }


  function changePage(nextPage) {

    if (
      nextPage < 1 ||
      nextPage > pagination.last_page ||
      nextPage === page
    ) {
      return
    }

    setLoading(true)
    setError('')
    setPage(nextPage)
  }


  const statsAvailable =
    !statsLoading && !statsError && statistics !== null


  return (

    <div className="space-y-6">

      {/* Page heading */}

      <section className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Network Management
          </p>

          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Network Sessions
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Monitor subscriber connectivity and network usage.
          </p>

        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={loading || statsLoading}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={
              loading || statsLoading
                ? 'animate-spin'
                : ''
            }
          />

          Refresh

        </button>

      </section>


      {/* Global statistics */}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          title="Total Sessions"
          value={statsAvailable ? statistics.total_sessions : '—'}
          icon={Activity}
          description="All recorded network sessions"
        />

        <StatCard
          title="Active Sessions"
          value={statsAvailable ? statistics.active_sessions : '—'}
          icon={Wifi}
          description="Sessions without a stop record"
        />

        <StatCard
          title="Total Download"
          value={statsAvailable ? formatBytes(statistics.download_bytes) : '—'}
          icon={ArrowDown}
          description="Cumulative download usage"
        />

        <StatCard
          title="Total Upload"
          value={statsAvailable ? formatBytes(statistics.upload_bytes) : '—'}
          icon={ArrowUp}
          description="Cumulative upload usage"
        />

      </section>


      {statsError && !statsLoading && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {statsError}
        </div>
      )}


      {statsAvailable && (
        <TrafficDistribution statistics={statistics} />
      )}


      {/* Session history */}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

        <div className="border-b border-slate-200 p-5">

          <h2 className="text-lg font-semibold text-slate-900">
            Session History
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Search and filter recorded subscriber sessions.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">

            <form
              onSubmit={handleSearch}
              className="flex flex-wrap items-center gap-2"
            >

              <div className="flex items-center gap-2 rounded-lg border border-slate-300 px-3">

                <Search
                  size={17}
                  className="text-slate-400"
                />

                <input
                  type="search"
                  aria-label="Exact subscriber username"
                  placeholder="Subscriber username..."
                  value={searchInput}
                  maxLength={100}
                  onChange={event =>
                    setSearchInput(event.target.value)
                  }
                  className="w-52 max-w-full py-2.5 text-sm outline-none"
                />

              </div>

              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm text-white"
              >
                Search
              </button>

              {username && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="px-2 text-sm text-slate-500"
                >
                  Clear
                </button>
              )}

            </form>


            <select
              aria-label="Session status"
              value={status}
              onChange={changeStatus}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value="all">All Sessions</option>
              <option value="active">Recorded Active</option>
              <option value="completed">Completed</option>
            </select>


            <select
              aria-label="Sessions per page"
              value={perPage}
              onChange={changePageSize}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value={5}>5 per page</option>
              <option value={15}>15 per page</option>
              <option value={25}>25 per page</option>
              <option value={50}>50 per page</option>
            </select>

          </div>

        </div>


        {/* Loading */}

        {loading && (

          <div role="status" className="flex flex-col items-center gap-3 py-20">

            <LoaderCircle
              size={32}
              className="animate-spin text-blue-600"
            />

            <p className="text-sm text-slate-500">
              Loading network sessions...
            </p>

          </div>

        )}


        {/* Error */}

        {!loading && error && (

          <div role="alert" className="flex flex-col items-center gap-3 p-10">

            <AlertCircle
              size={32}
              className="text-red-500"
            />

            <p className="text-sm text-red-600">
              {error}
            </p>

            <button
              type="button"
              onClick={refresh}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white"
            >
              Try Again
            </button>

          </div>

        )}


        {/* Empty state */}

        {!loading && !error && sessions.length === 0 && (

          <div className="flex flex-col items-center gap-3 py-20">

            <Activity
              size={40}
              className="text-slate-300"
            />

            <p className="font-medium text-slate-700">
              No network sessions found
            </p>

            <p className="text-sm text-slate-400">
              Try changing your search or status filter.
            </p>

          </div>

        )}


        {/* Session records */}

        {!loading && !error && sessions.length > 0 && (

          <div className="overflow-x-auto">

            <table className="w-full whitespace-nowrap text-left text-sm">

              <thead className="bg-slate-50 text-xs uppercase text-slate-500">

                <tr>
                  <th className="px-5 py-4">Subscriber</th>
                  <th className="px-5 py-4">IP Address</th>
                  <th className="px-5 py-4">Started At</th>
                  <th className="px-5 py-4">Stopped At</th>
                  <th className="px-5 py-4">Duration</th>
                  <th className="px-5 py-4">Download</th>
                  <th className="px-5 py-4">Upload</th>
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
                        {session.session_id}
                      </p>

                    </td>

                    <td className="px-5 py-4 font-mono text-xs">
                      {session.ip_address || '—'}
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {formatDate(session.started_at)}
                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {formatDate(session.stopped_at)}
                    </td>

                    <td className="px-5 py-4">
                      {formatDuration(session.duration_seconds)}
                    </td>

                    <td className="px-5 py-4 text-blue-600">
                      {formatBytes(session.download_bytes)}
                    </td>

                    <td className="px-5 py-4 text-emerald-600">
                      {formatBytes(session.upload_bytes)}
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

                      {session.termination_reason && (
                        <p className="mt-2 text-xs text-slate-400">
                          {session.termination_reason}
                        </p>
                      )}

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}


        {/* Pagination */}

        {!loading && !error && (

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 p-5">

            <p className="text-xs text-slate-500">

              Showing {pagination.from ?? 0}–{pagination.to ?? 0}
              {' '}of {pagination.total} sessions

            </p>

            <div className="flex items-center gap-2">

              <button
                type="button"
                aria-label="Previous page"
                disabled={page <= 1}
                onClick={() => changePage(page - 1)}
                className="rounded-lg border border-slate-200 p-2 disabled:opacity-30"
              >
                <ChevronLeft size={18} />
              </button>

              <span className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white">
                {page}
              </span>

              <button
                type="button"
                aria-label="Next page"
                disabled={page >= pagination.last_page}
                onClick={() => changePage(page + 1)}
                className="rounded-lg border border-slate-200 p-2 disabled:opacity-30"
              >
                <ChevronRight size={18} />
              </button>

            </div>

          </div>

        )}

      </section>


      <p className="text-xs text-slate-400">
        Recorded active sessions indicate accounting records
        without a stop timestamp. They do not necessarily
        represent subscribers currently connected to the network.
      </p>

    </div>
  )
}