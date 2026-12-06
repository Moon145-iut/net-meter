import { useEffect, useState } from 'react'

import {
  Users,
  Wifi,
  UserMinus,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  LoaderCircle,
  ShieldCheck,
} from 'lucide-react'

import { getRadiusAccounts } from '../services/radius'


function formatGroup(group) {
  if (!group) return 'Unassigned'

  return group
    .replace(/^NETOPS_/, '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, char => char.toUpperCase())
}


function StatCard({
  title,
  value,
  icon: Icon,
  description,
}) {
  return (
    <div className="rounded-xl border border-slate-200
                    bg-white p-5 shadow-sm">

      <div className="flex items-center justify-between">

        <p className="text-sm font-medium text-slate-500">
          {title}
        </p>

        <div className="rounded-lg bg-blue-50 p-2">
          <Icon size={20} className="text-blue-600" />
        </div>

      </div>

      <p className="mt-4 text-3xl font-bold
                    tracking-tight text-slate-900">
        {value}
      </p>

      <p className="mt-2 text-xs text-slate-400">
        {description}
      </p>

    </div>
  )
}


export default function RadiusAccounts() {

  const [accounts, setAccounts] = useState([])
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')

  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(15)

  const [pagination, setPagination] = useState({
    total: 0,
    current_page: 1,
    last_page: 1,
    from: null,
    to: null,
  })

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshCount, setRefreshCount] = useState(0)


  useEffect(() => {

    const controller = new AbortController()
    let active = true

    async function loadAccounts() {

      try {

        const response = await getRadiusAccounts(
          {
            search,
            page,
            per_page: perPage,
          },
          controller.signal
        )

        if (!active) return

        setAccounts(response.data)

        setPagination({
          total: response.total,
          current_page: response.current_page,
          last_page: response.last_page,
          from: response.from,
          to: response.to,
        })

        setError('')

      } catch {

        if (!active || controller.signal.aborted) {
          return
        }

        setAccounts([])

        setError(
          'Unable to retrieve subscriber accounts. ' +
          'Please check the Laravel backend.'
        )

      } finally {

        if (active) {
          setLoading(false)
        }

      }
    }

    loadAccounts()

    return () => {
      active = false
      controller.abort()
    }

  }, [search, page, perPage, refreshCount])


  function handleSearch(event) {

    event.preventDefault()

    setLoading(true)
    setError('')
    setPage(1)
    setSearch(searchInput.trim())

    setRefreshCount(count => count + 1)
  }


  function clearSearch() {

    setLoading(true)
    setError('')
    setSearchInput('')
    setSearch('')
    setPage(1)

    setRefreshCount(count => count + 1)
  }


  function refreshAccounts() {

    setLoading(true)
    setError('')
    setRefreshCount(count => count + 1)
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


  function changePageSize(event) {

    setLoading(true)
    setError('')
    setPage(1)
    setPerPage(Number(event.target.value))
  }


  const assignedCount = accounts.filter(
    account => account.has_package
  ).length

  const unassignedCount =
    accounts.length - assignedCount


  return (

    <div className="space-y-6">

      {/* Page heading */}

      <section className="flex flex-wrap items-center
                          justify-between gap-4">

        <div>

          <p className="text-xs font-semibold uppercase
                        tracking-wider text-blue-600">
            Network Management
          </p>

          <h1 className="mt-2 text-3xl font-bold
                         tracking-tight text-slate-900">
            RADIUS Accounts
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Monitor subscriber accounts and network
            package assignments.
          </p>

        </div>

        <button
          type="button"
          onClick={refreshAccounts}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg
                     bg-blue-600 px-4 py-2.5 text-sm
                     font-medium text-white
                     hover:bg-blue-700
                     disabled:opacity-50"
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

        <StatCard
          title="Total Accounts"
          value={loading || error ? '—' : pagination.total}
          icon={Users}
          description="Accounts matching current search"
        />

        <StatCard
          title="Assigned Packages"
          value={loading || error ? '—' : assignedCount}
          icon={Wifi}
          description="Assigned accounts on this page"
        />

        <StatCard
          title="Unassigned Accounts"
          value={loading || error ? '—' : unassignedCount}
          icon={UserMinus}
          description="Unassigned accounts on this page"
        />

      </section>


      {/* Security notice */}

      <div className="flex items-start gap-3 rounded-lg
                      border border-blue-100
                      bg-blue-50 p-4">

        <ShieldCheck
          size={20}
          className="shrink-0 text-blue-600"
        />

        <div>

          <p className="text-sm font-medium text-blue-800">
            Read-only network monitoring
          </p>

          <p className="mt-1 text-xs text-blue-700">
            Subscriber credentials are protected.
            This interface does not expose passwords
            or modify RADIUS authentication records.
          </p>

        </div>

      </div>


      {/* Accounts table */}

      <section className="overflow-hidden rounded-xl
                          border border-slate-200
                          bg-white shadow-sm">

        <div className="border-b border-slate-200 p-5">

          <div className="flex flex-wrap items-center
                          justify-between gap-4">

            <form
              onSubmit={handleSearch}
              className="flex flex-wrap items-center gap-2"
            >

              <div className="flex items-center gap-2
                              rounded-lg border
                              border-slate-300 px-3">

                <Search
                  size={18}
                  className="text-slate-400"
                />

                <input
                  type="search"
                  aria-label="Search subscriber username"
                  placeholder="Search by username..."
                  value={searchInput}
                  maxLength={100}
                  onChange={event =>
                    setSearchInput(event.target.value)
                  }
                  className="w-56 max-w-full bg-transparent
                             py-2.5 text-sm outline-none"
                />

              </div>

              <button
                type="submit"
                className="rounded-lg bg-slate-900
                           px-4 py-2.5 text-sm
                           font-medium text-white
                           hover:bg-slate-700"
              >
                Search
              </button>

              {search && (
                <button
                  type="button"
                  onClick={clearSearch}
                  className="px-2 text-sm text-slate-500
                             hover:text-slate-900"
                >
                  Clear
                </button>
              )}

            </form>


            <select
              aria-label="Accounts per page"
              value={perPage}
              onChange={changePageSize}
              className="rounded-lg border border-slate-300
                         bg-white px-3 py-2.5
                         text-sm text-slate-600"
            >

              <option value={5}>5 per page</option>
              <option value={15}>15 per page</option>
              <option value={25}>25 per page</option>
              <option value={50}>50 per page</option>
              <option value={100}>100 per page</option>

            </select>

          </div>

        </div>


        {/* Loading state */}

        {loading && (

          <div role="status" className="flex flex-col
                          items-center justify-center
                          gap-3 py-20">

            <LoaderCircle
              size={32}
              className="animate-spin text-blue-600"
            />

            <p className="text-sm text-slate-500">
              Loading subscriber accounts...
            </p>

          </div>

        )}


        {/* Error state */}

        {!loading && error && (

          <div role="alert" className="flex flex-col
                          items-center justify-center
                          gap-3 p-10">

            <AlertCircle
              size={32}
              className="text-red-500"
            />

            <p className="text-center text-sm text-red-600">
              {error}
            </p>

            <button
              type="button"
              onClick={refreshAccounts}
              className="rounded-lg bg-slate-900
                         px-4 py-2 text-sm text-white"
            >
              Try Again
            </button>

          </div>

        )}


        {/* Empty state */}

        {!loading && !error && accounts.length === 0 && (

          <div className="flex flex-col items-center
                          justify-center gap-3 py-20">

            <Users
              size={40}
              className="text-slate-300"
            />

            <p className="font-medium text-slate-700">
              No subscriber accounts found
            </p>

            <p className="text-sm text-slate-400">
              Try changing your search criteria or page.
            </p>

          </div>

        )}


        {/* Subscriber records */}

        {!loading && !error && accounts.length > 0 && (

          <div className="overflow-x-auto">

            <table className="w-full text-left text-sm">

              <thead className="bg-slate-50 text-xs
                                uppercase tracking-wide
                                text-slate-500">

                <tr>
                  <th className="px-5 py-4">Username</th>
                  <th className="px-5 py-4">Primary Package</th>
                  <th className="px-5 py-4">Groups</th>
                  <th className="px-5 py-4">Assignment</th>
                </tr>

              </thead>

              <tbody className="divide-y divide-slate-100">

                {accounts.map(account => (

                  <tr
                    key={account.username}
                    className="hover:bg-slate-50"
                  >

                    <td className="px-5 py-4">

                      <div className="flex items-center gap-3">

                        <div className="flex h-9 w-9
                                        items-center
                                        justify-center
                                        rounded-full
                                        bg-blue-100
                                        font-semibold
                                        text-blue-700">

                          {account.username
                            .charAt(0)
                            .toUpperCase()}

                        </div>

                        <span className="font-medium
                                         text-slate-800">
                          {account.username}
                        </span>

                      </div>

                    </td>


                    <td className="px-5 py-4">

                      <span className="font-medium
                                       text-blue-600">

                        {formatGroup(account.primary_group)}

                      </span>

                    </td>


                    <td className="px-5 py-4">

                      <div className="flex flex-wrap gap-2">

                        {account.groups.length === 0
                          ? '—'
                          : account.groups.map(group => (

                            <span
                              key={group}
                              className="rounded-md
                                         bg-slate-100
                                         px-2 py-1 text-xs
                                         text-slate-600"
                            >
                              {formatGroup(group)}
                            </span>

                          ))}

                      </div>

                    </td>


                    <td className="px-5 py-4">

                      <span className={
                        account.has_package
                          ? 'rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700'
                          : 'rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700'
                      }>

                        {account.has_package
                          ? 'Assigned'
                          : 'Unassigned'}

                      </span>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}


        {/* Pagination */}

        {!loading && !error && (

          <div className="flex flex-wrap items-center
                          justify-between gap-4
                          border-t border-slate-200 p-5">

            <p className="text-xs text-slate-500">

              Showing {pagination.from ?? 0}–{pagination.to ?? 0}
              {' '}of {pagination.total} accounts

            </p>

            <div className="flex items-center gap-2">

              <button
                type="button"
                aria-label="Previous page"
                disabled={page <= 1}
                onClick={() => changePage(page - 1)}
                className="rounded-lg border border-slate-200
                           p-2 hover:bg-slate-50
                           disabled:opacity-30"
              >
                <ChevronLeft size={18} />
              </button>

              <span className="rounded-lg bg-blue-600
                               px-4 py-2 text-sm
                               font-medium text-white">
                {page}
              </span>

              <button
                type="button"
                aria-label="Next page"
                disabled={page >= pagination.last_page}
                onClick={() => changePage(page + 1)}
                className="rounded-lg border border-slate-200
                           p-2 hover:bg-slate-50
                           disabled:opacity-30"
              >
                <ChevronRight size={18} />
              </button>

            </div>

          </div>

        )}

      </section>

    </div>
  )
}