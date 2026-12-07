import { useEffect, useState } from 'react'

import {
  Users,
  UserCheck,
  UserMinus,
  UserX,
  Plus,
  Search,
  RefreshCw,
  Eye,
  Pencil,
  Archive,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
} from 'lucide-react'

import { useAuth } from '../context/AuthContext'
import CustomerForm from '../components/CustomerForm'

import {
  getCustomers,
  archiveCustomer,
} from '../services/customers'

const emptySummary = {
  total: 0,
  active: 0,
  inactive: 0,
  suspended: 0,
}

const statusStyles = {
  active: 'bg-emerald-50 text-emerald-700',
  inactive: 'bg-slate-100 text-slate-600',
  suspended: 'bg-red-50 text-red-700',
}

function StatCard({ label, value, icon: Icon, color }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{label}</p>
        <Icon size={22} className={color} />
      </div>
      <p className="mt-4 text-3xl font-bold text-slate-900">{value}</p>
    </div>
  )
}

function StatusBadge({ status }) {
  return (
    <span className={
      `rounded-full px-3 py-1 text-xs font-medium capitalize ${
        statusStyles[status] ?? statusStyles.inactive
      }`
    }>
      {status}
    </span>
  )
}

function CustomerDetails({ customer, onClose }) {
  const details = [
    ['Customer Code', customer.customer_code],
    ['Full Name', customer.full_name],
    ['Email', customer.email],
    ['Phone', customer.phone],
    ['Alternate Phone', customer.alternate_phone],
    ['Address', customer.address],
    ['Area', customer.area],
    ['City', customer.city],
    ['Subscriptions', customer.subscriptions_count],
    ['Notes', customer.notes],
  ]

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Customer Details
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {customer.customer_code}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-sm text-slate-500"
        >
          Close
        </button>
      </div>

      <div className="mt-5">
        <StatusBadge status={customer.status} />
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {details.map(([label, value]) => (
          <div
            key={label}
            className="rounded-lg bg-slate-50 p-3"
          >
            <p className="text-xs text-slate-500">{label}</p>
            <p className="mt-1 break-words text-sm font-medium text-slate-800">
              {value ?? '—'}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function Customers() {
  const { hasPermission } = useAuth()
  const canManage = hasPermission('customers.manage')

  const [customers, setCustomers] = useState([])
  const [summary, setSummary] = useState(emptySummary)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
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
  const [success, setSuccess] = useState('')
  const [refreshCount, setRefreshCount] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState(null)
  const [viewingCustomer, setViewingCustomer] = useState(null)
  const [archiving, setArchiving] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function loadCustomers() {
      try {
        const params = {
          page,
          per_page: perPage,
        }

        if (search) params.search = search
        if (status) params.status = status

        const response = await getCustomers(
          params,
          controller.signal
        )

        if (!Array.isArray(response?.data)) {
          throw new Error('Invalid customer API response')
        }

        if (!active) return

        if (page > response.last_page) {
          setPage(response.last_page)
          return
        }

        setCustomers(response.data)
        setSummary(response.summary ?? emptySummary)
        setPagination({
          total: response.total,
          last_page: response.last_page,
          from: response.from,
          to: response.to,
        })
        setError('')

      } catch (err) {
        if (!active || controller.signal.aborted) return

        setCustomers([])
        setError(
          err.response?.status === 403
            ? 'You do not have permission to view customers.'
            : 'Unable to retrieve customer records.'
        )

      } finally {
        if (active) setLoading(false)
      }
    }

    loadCustomers()

    return () => {
      active = false
      controller.abort()
    }
  }, [search, status, page, perPage, refreshCount])

  function refresh() {
    setLoading(true)
    setError('')
    setRefreshCount(count => count + 1)
  }

  function handleSearch(event) {
    event.preventDefault()
    setPage(1)
    setSearch(searchInput.trim())
    refresh()
  }

  function clearFilters() {
    setSearchInput('')
    setSearch('')
    setStatus('')
    setPage(1)
    refresh()
  }

  function openCreate() {
    setViewingCustomer(null)
    setEditingCustomer(null)
    setFormOpen(true)
    setSuccess('')
  }

  function openEdit(customer) {
    setViewingCustomer(null)
    setEditingCustomer(customer)
    setFormOpen(true)
    setSuccess('')
  }

  function closeForm() {
    setFormOpen(false)
    setEditingCustomer(null)
  }

  function handleSuccess(message) {
    closeForm()
    setSuccess(message || 'Customer saved successfully.')
    setPage(1)
    refresh()
  }

  async function handleArchive(customer) {
    if (archiving !== null || !canManage) return

    const confirmed = window.confirm(
      `Archive ${customer.full_name}? This customer will be removed from the active customer directory.`
    )

    if (!confirmed) return

    setArchiving(customer.id)
    setError('')
    setSuccess('')

    try {
      const response = await archiveCustomer(customer.id)
      setSuccess(response.message || 'Customer archived successfully.')
      setViewingCustomer(null)
      closeForm()
      setPage(1)
      refresh()
    } catch (err) {
      const statusCode = err.response?.status

      if (statusCode === 409) {
        setError('This customer cannot be archived because they have open subscriptions.')
      } else if (statusCode === 403) {
        setError('You do not have permission to archive customers.')
      } else {
        setError('Unable to archive customer.')
      }
    } finally {
      setArchiving(null)
    }
  }

  function changePage(nextPage) {
    if (
      nextPage < 1 ||
      nextPage > pagination.last_page ||
      nextPage === page
    ) return

    setLoading(true)
    setPage(nextPage)
  }

  const statsAvailable = !loading && !error

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Business Management
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">
            Customers
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage customer profiles and service information.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? 'animate-spin' : ''}
            />
            Refresh
          </button>

          {canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus size={18} />
              Add Customer
            </button>
          )}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Customers"
          value={statsAvailable ? summary.total : '—'}
          icon={Users}
          color="text-blue-600"
        />
        <StatCard
          label="Active Customers"
          value={statsAvailable ? summary.active : '—'}
          icon={UserCheck}
          color="text-emerald-600"
        />
        <StatCard
          label="Inactive Customers"
          value={statsAvailable ? summary.inactive : '—'}
          icon={UserMinus}
          color="text-slate-500"
        />
        <StatCard
          label="Suspended Customers"
          value={statsAvailable ? summary.suspended : '—'}
          icon={UserX}
          color="text-red-500"
        />
      </section>

      {success && (
        <div
          role="status"
          className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
        >
          {success}
          <button type="button" onClick={() => setSuccess('')}>
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {formOpen && canManage && (
        <CustomerForm
          key={editingCustomer?.id ?? 'new'}
          customer={editingCustomer}
          onClose={closeForm}
          onSuccess={handleSuccess}
        />
      )}

      {viewingCustomer && (
        <CustomerDetails
          customer={viewingCustomer}
          onClose={() => setViewingCustomer(null)}
        />
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-5">
          <h2 className="text-lg font-semibold text-slate-900">
            Customer Directory
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Search and manage registered customers.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <form onSubmit={handleSearch} className="flex flex-wrap gap-2">
              <div className="flex items-center gap-2 rounded-lg border border-slate-300 px-3">
                <Search size={17} className="text-slate-400" />
                <input
                  type="search"
                  aria-label="Search customers"
                  value={searchInput}
                  maxLength={150}
                  onChange={event => setSearchInput(event.target.value)}
                  placeholder="Name, phone, code..."
                  className="w-48 py-2.5 text-sm outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white"
              >
                Search
              </button>
            </form>

            <select
              aria-label="Filter customer status"
              value={status}
              onChange={event => {
                setStatus(event.target.value)
                setPage(1)
                refresh()
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="suspended">Suspended</option>
            </select>

            <select
              aria-label="Customers per page"
              value={perPage}
              onChange={event => {
                setPerPage(Number(event.target.value))
                setPage(1)
                refresh()
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value={5}>5 per page</option>
              <option value={15}>15 per page</option>
              <option value={25}>25 per page</option>
              <option value={50}>50 per page</option>
            </select>

            <button
              type="button"
              onClick={clearFilters}
              className="text-sm text-slate-500 hover:text-slate-900"
            >
              Clear Filters
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center gap-3 py-20">
            <LoaderCircle
              size={32}
              className="animate-spin text-blue-600"
            />
            <p className="text-sm text-slate-500">
              Loading customers...
            </p>
          </div>
        ) : customers.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16">
            <Users size={42} className="text-slate-300" />
            <p className="font-medium text-slate-700">
              {error
                ? 'Customer records unavailable'
                : 'No customers found'}
            </p>
            <p className="text-sm text-slate-400">
              Try refreshing or changing your filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-4">Customer</th>
                  <th className="px-5 py-4">Phone</th>
                  <th className="px-5 py-4">Area / City</th>
                  <th className="px-5 py-4">Subscriptions</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map(customer => (
                  <tr
                    key={customer.id}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-900">
                        {customer.full_name}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {customer.customer_code}
                      </p>
                    </td>
                    <td className="px-5 py-4">{customer.phone}</td>
                    <td className="px-5 py-4 text-slate-600">
                      {[customer.area, customer.city]
                        .filter(Boolean)
                        .join(', ') || '—'}
                    </td>
                    <td className="px-5 py-4 font-medium">
                      {customer.subscriptions_count ?? 0}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={customer.status} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          title="View customer"
                          aria-label={`View ${customer.full_name}`}
                          onClick={() => {
                            closeForm()
                            setViewingCustomer(customer)
                          }}
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                        >
                          <Eye size={18} />
                        </button>

                        {canManage && (
                          <>
                            <button
                              type="button"
                              title="Edit customer"
                              aria-label={`Edit ${customer.full_name}`}
                              onClick={() => openEdit(customer)}
                              className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                            >
                              <Pencil size={18} />
                            </button>
                            <button
                              type="button"
                              title="Archive customer"
                              aria-label={`Archive ${customer.full_name}`}
                              disabled={archiving !== null}
                              onClick={() => handleArchive(customer)}
                              className="rounded-lg p-2 text-red-500 hover:bg-red-50 disabled:opacity-40"
                            >
                              {archiving === customer.id
                                ? <LoaderCircle size={18} className="animate-spin" />
                                : <Archive size={18} />}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && customers.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-5">
            <p className="text-xs text-slate-500">
              Showing {pagination.from ?? 0}
              {'–'}
              {pagination.to ?? 0}
              {' of '}
              {pagination.total} customers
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
        Archived customers are retained for historical records.
        Changing customer status does not automatically disable
        their network connection.
      </p>
    </div>
  )
}
