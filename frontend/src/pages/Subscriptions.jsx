import { useEffect, useState } from 'react'

import {
  Layers,
  CheckCircle,
  Clock,
  PauseCircle,
  XCircle,
  Calendar,
  Search,
  RefreshCw,
  Eye,
  LoaderCircle,
  ChevronLeft,
  ChevronRight,
  Plus,
  Pencil,
} from 'lucide-react'

import { useAuth } from '../context/AuthContext'
import SubscriptionForm from '../components/SubscriptionForm'
import SubscriptionLifecycle from '../components/SubscriptionLifecycle'

import {
  getSubscriptions,
  cancelSubscription,
} from '../services/subscriptions'


// Status colors

const statusStyles = {
  active: 'bg-emerald-50 text-emerald-700',
  pending: 'bg-amber-50 text-amber-700',
  suspended: 'bg-orange-50 text-orange-700',
  cancelled: 'bg-red-50 text-red-700',
  expired: 'bg-slate-100 text-slate-600',
  provisioned: 'bg-emerald-50 text-emerald-700',
  failed: 'bg-red-50 text-red-700',
  deprovisioned: 'bg-slate-100 text-slate-600',
}


// Statistics configuration

const statCards = [
  {
    key: 'total',
    label: 'Total Subscriptions',
    icon: Layers,
    color: 'text-blue-600',
  },
  {
    key: 'active',
    label: 'Active',
    icon: CheckCircle,
    color: 'text-emerald-600',
  },
  {
    key: 'pending',
    label: 'Pending',
    icon: Clock,
    color: 'text-amber-600',
  },
  {
    key: 'suspended',
    label: 'Suspended',
    icon: PauseCircle,
    color: 'text-orange-600',
  },
  {
    key: 'cancelled',
    label: 'Cancelled',
    icon: XCircle,
    color: 'text-red-500',
  },
  {
    key: 'expired',
    label: 'Expired',
    icon: Calendar,
    color: 'text-slate-500',
  },
]


// Currency formatting

function formatMoney(amount, currency = 'BDT') {
  if (amount == null) return '—'

  return new Intl.NumberFormat('en-BD', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(Number(amount))
}


// Date formatting

function formatDate(value) {
  return value ? String(value).slice(0, 10) : '—'
}


// Status badge component

function StatusBadge({ status }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
        statusStyles[status] ?? 'bg-slate-100 text-slate-600'
      }`}
    >
      {status || 'Unknown'}
    </span>
  )
}


// Statistics card component

function StatCard({ label, value, icon: Icon, color }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

      <div className="flex items-center justify-between gap-2">

        <p className="text-sm text-slate-500">
          {label}
        </p>

        <Icon size={22} className={color} />

      </div>

      <p className="mt-4 text-3xl font-bold text-slate-900">
        {value}
      </p>

    </div>
  )
}


// Subscription details component

function SubscriptionDetails({ subscription, onClose }) {
  const details = [
    ['Subscription Code', subscription.subscription_code],
    ['Customer', subscription.customer?.full_name],
    ['Customer Code', subscription.customer?.customer_code],
    ['Internet Plan', subscription.internet_plan?.name],
    ['RADIUS Username', subscription.radius_username],
    ['RADIUS Group', subscription.radius_group],

    [
      'Agreed Monthly Fee',
      formatMoney(
        subscription.agreed_monthly_fee,
        subscription.currency
      ),
    ],

    [
      'Installation Fee',
      formatMoney(
        subscription.installation_fee,
        subscription.currency
      ),
    ],

    ['Billing Cycle', subscription.billing_cycle],
    ['Start Date', formatDate(subscription.start_date)],
    ['Activation Date', formatDate(subscription.activation_date)],
    ['Next Billing Date', formatDate(subscription.next_billing_date)],
    ['End Date', formatDate(subscription.end_date)],
    ['Invoices', subscription.invoices_count],
    ['Service Address', subscription.service_address],
    ['Notes', subscription.notes],
  ]

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

      <div className="flex items-center justify-between border-b border-slate-100 pb-4">

        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Subscription Details
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            {subscription.subscription_code}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="text-sm text-slate-500 hover:text-slate-900"
        >
          Close
        </button>

      </div>

      <div className="mt-5 flex flex-wrap gap-3">

        <StatusBadge status={subscription.status} />

        <StatusBadge
          status={subscription.provisioning_status}
        />

      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">

        {details.map(([label, value]) => (
          <div
            key={label}
            className="rounded-lg bg-slate-50 p-4"
          >

            <p className="text-xs text-slate-500">
              {label}
            </p>

            <p className="mt-2 break-words text-sm font-medium text-slate-800">
              {value ?? '—'}
            </p>

          </div>
        ))}

      </div>

    </section>
  )
}


// Main Subscriptions component

export default function Subscriptions() {

  const { hasPermission } = useAuth()

  const canManage = hasPermission('subscriptions.manage')


  // Subscription records and statistics

  const [subscriptions, setSubscriptions] = useState([])
  const [summary, setSummary] = useState({})


  // Search and filters

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')

  const [status, setStatus] = useState('')
  const [provisioningStatus, setProvisioningStatus] = useState('')


  // Pagination

  const [page, setPage] = useState(1)

  const [pagination, setPagination] = useState({
    total: 0,
    last_page: 1,
    from: null,
    to: null,
  })


  // Loading and feedback

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [refreshCount, setRefreshCount] = useState(0)


  // Details, cancellation and form state

  const [viewing, setViewing] = useState(null)
  const [cancelling, setCancelling] = useState(null)

  const [subscriptionForm, setSubscriptionForm] = useState(null)


  // Retrieve subscription records

  useEffect(() => {

    const controller = new AbortController()
    let active = true

    async function loadSubscriptions() {

      try {

        const params = {
          page,
          per_page: 15,
        }

        if (search) {
          params.search = search
        }

        if (status) {
          params.status = status
        }

        if (provisioningStatus) {
          params.provisioning_status = provisioningStatus
        }

        const response = await getSubscriptions(
          params,
          controller.signal
        )

        if (!Array.isArray(response?.data)) {
          throw new Error('Invalid subscription API response')
        }

        if (!active) return

        if (page > response.last_page) {
          active = false
          setPage(response.last_page)
          return
        }

        setSubscriptions(response.data)

        setSummary(response.summary ?? {})

        setPagination({
          total: response.total,
          last_page: response.last_page,
          from: response.from,
          to: response.to,
        })

        setError('')

      } catch (err) {

        if (!active || controller.signal.aborted) return

        setSubscriptions([])
        setSummary({})

        setError(
          err.response?.status === 403
            ? 'You do not have permission to view subscriptions.'
            : 'Unable to retrieve subscriptions.'
        )

      } finally {

        if (active) {
          setLoading(false)
        }

      }
    }

    loadSubscriptions()

    return () => {
      active = false
      controller.abort()
    }

  }, [
    search,
    status,
    provisioningStatus,
    page,
    refreshCount,
  ])


  // Refresh subscription records

  function refresh() {
    setLoading(true)
    setError('')
    setRefreshCount(value => value + 1)
  }


  // Search subscriptions

  function handleSearch(event) {
    event.preventDefault()

    setPage(1)
    setSearch(searchInput.trim())

    refresh()
  }


  // Reset all filters

  function clearFilters() {
    setSearchInput('')
    setSearch('')
    setStatus('')
    setProvisioningStatus('')
    setPage(1)

    refresh()
  }


  // Change pagination page

  function changePage(nextPage) {

    if (
      nextPage < 1 ||
      nextPage > pagination.last_page ||
      nextPage === page
    ) {
      return
    }

    setLoading(true)
    setPage(nextPage)
  }


  // Check whether subscription can be edited or cancelled

  function canCancel(subscription) {
    return (
      canManage &&
      subscription.status === 'pending' &&
      subscription.provisioning_status === 'pending' &&
      subscription.invoices_count != null &&
      Number(subscription.invoices_count) === 0
    )
  }


  // Cancel subscription

  async function handleCancel(subscription) {

    if (
      !canCancel(subscription) ||
      cancelling !== null
    ) {
      return
    }

    const confirmed = window.confirm(
      `Cancel subscription ${subscription.subscription_code}?`
    )

    if (!confirmed) return

    setCancelling(subscription.id)
    setError('')
    setSuccess('')

    try {

      const response = await cancelSubscription(
        subscription.id
      )

      setSuccess(
        response.message ||
        'Subscription cancelled successfully.'
      )

      setViewing(null)

      refresh()

    } catch (err) {

      const code = err.response?.status

      if (code === 409) {

        setError(
          'This subscription cannot be cancelled.'
        )

      } else if (code === 403) {

        setError(
          'You do not have permission to cancel subscriptions.'
        )

      } else {

        setError(
          'Unable to cancel subscription.'
        )

      }

    } finally {

      setCancelling(null)

    }
  }


  // Open new subscription form

  function openCreate() {

    if (!canManage || cancelling !== null) return

    setViewing(null)
    setSuccess('')
    setError('')

    setSubscriptionForm({
      subscription: null,
    })
  }


  // Open edit subscription form

  function openEdit(subscription) {

    if (
      !canCancel(subscription) ||
      cancelling !== null
    ) {
      return
    }

    setViewing(null)
    setSuccess('')
    setError('')

    setSubscriptionForm({
      subscription,
    })
  }


  // Handle successful creation or editing

  function handleFormSuccess(message) {

    setSubscriptionForm(null)

    setSuccess(
      message || 'Subscription saved successfully.'
    )

    setPage(1)

    refresh()
  }


  // Render the form after all React Hooks

  if (subscriptionForm && canManage) {

    return (
      <SubscriptionForm
        key={subscriptionForm.subscription?.id ?? 'new'}
        subscription={subscriptionForm.subscription}
        onClose={() => setSubscriptionForm(null)}
        onSuccess={handleFormSuccess}
      />
    )
  }


  // Render subscription directory

  return (
    <div className="space-y-6">

      {/* Page header */}

      <section className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Business Management
          </p>

          <h1 className="mt-2 text-3xl font-bold text-slate-900">
            Subscriptions
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage customer internet subscriptions and billing agreements.
          </p>

        </div>


        {/* Header action buttons */}

        <div className="flex flex-wrap items-center gap-2">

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
              disabled={cancelling !== null}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >

              <Plus size={18} />

              New Subscription

            </button>

          )}

        </div>

      </section>

      {canManage && (
        <SubscriptionLifecycle onChanged={refresh} />
      )}

      {/* Statistics */}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">

        {statCards.map(card => (

          <StatCard
            key={card.key}
            label={card.label}
            value={
              loading || summary[card.key] == null
                ? '—'
                : summary[card.key]
            }
            icon={card.icon}
            color={card.color}
          />

        ))}

      </section>


      {/* Success message */}

      {success && (

        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
        >
          {success}
        </div>

      )}


      {/* Error message */}

      {error && (

        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>

      )}


      {/* Subscription details */}

      {viewing && (

        <SubscriptionDetails
          subscription={viewing}
          onClose={() => setViewing(null)}
        />

      )}


      {/* Subscription directory */}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

        <div className="border-b border-slate-200 p-5">

          <h2 className="text-lg font-semibold text-slate-900">
            Subscription Directory
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            View customer packages, pricing and provisioning information.
          </p>


          {/* Search and filters */}

          <div className="mt-5 flex flex-wrap gap-3">

            <form
              onSubmit={handleSearch}
              className="flex flex-wrap gap-2"
            >

              <div className="flex items-center gap-2 rounded-lg border border-slate-300 px-3">

                <Search
                  size={17}
                  className="text-slate-400"
                />

                <input
                  type="search"
                  aria-label="Search subscriptions"
                  value={searchInput}
                  maxLength={150}
                  onChange={event =>
                    setSearchInput(event.target.value)
                  }
                  placeholder="Customer, code, username..."
                  className="w-52 py-2.5 text-sm outline-none"
                />

              </div>


              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white"
              >
                Search
              </button>

            </form>


            {/* Subscription status filter */}

            <select
              aria-label="Subscription status"
              value={status}
              onChange={event => {
                setStatus(event.target.value)
                setPage(1)
                refresh()
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >

              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="cancelled">Cancelled</option>
              <option value="expired">Expired</option>

            </select>


            {/* Provisioning status filter */}

            <select
              aria-label="Provisioning status"
              value={provisioningStatus}
              onChange={event => {
                setProvisioningStatus(event.target.value)
                setPage(1)
                refresh()
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >

              <option value="">
                All Provisioning States
              </option>

              <option value="pending">Pending</option>
              <option value="provisioned">Provisioned</option>
              <option value="failed">Failed</option>
              <option value="deprovisioned">Deprovisioned</option>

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


        {/* Loading state */}

        {loading ? (

          <div className="flex flex-col items-center gap-3 py-20">

            <LoaderCircle
              size={32}
              className="animate-spin text-blue-600"
            />

            <p className="text-sm text-slate-500">
              Loading subscriptions...
            </p>

          </div>

        ) : subscriptions.length === 0 ? (

          /* Empty state */

          <div className="flex flex-col items-center gap-3 py-16">

            <Layers
              size={42}
              className="text-slate-300"
            />

            <p className="font-medium text-slate-700">
              {error
                ? 'Subscriptions unavailable'
                : 'No subscriptions found'}
            </p>

          </div>

        ) : (

          /* Subscription table */

          <div className="overflow-x-auto">

            <table className="w-full whitespace-nowrap text-left text-sm">

              <thead className="bg-slate-50 text-xs uppercase text-slate-500">

                <tr>

                  <th className="px-5 py-4">
                    Customer
                  </th>

                  <th className="px-5 py-4">
                    Internet Plan
                  </th>

                  <th className="px-5 py-4">
                    Monthly Fee
                  </th>

                  <th className="px-5 py-4">
                    Billing Cycle
                  </th>

                  <th className="px-5 py-4">
                    RADIUS Username
                  </th>

                  <th className="px-5 py-4">
                    Status
                  </th>

                  <th className="px-5 py-4">
                    Provisioning
                  </th>

                  <th className="px-5 py-4">
                    Actions
                  </th>

                </tr>

              </thead>


              <tbody className="divide-y divide-slate-100">

                {subscriptions.map(subscription => (

                  <tr
                    key={subscription.id}
                    className="hover:bg-slate-50"
                  >

                    {/* Customer information */}

                    <td className="px-5 py-4">

                      <p className="font-medium text-slate-900">

                        {subscription.customer?.full_name ?? '—'}

                      </p>

                      <p className="mt-1 text-xs text-slate-400">

                        {subscription.subscription_code}

                      </p>

                    </td>


                    {/* Internet package */}

                    <td className="px-5 py-4">

                      <p className="font-medium text-slate-700">

                        {subscription.internet_plan?.name ?? '—'}

                      </p>

                      <p className="mt-1 text-xs text-slate-400">

                        {subscription.internet_plan?.download_mbps ?? '—'} Mbps

                      </p>

                    </td>


                    {/* Monthly fee */}

                    <td className="px-5 py-4 font-medium text-slate-800">

                      {formatMoney(
                        subscription.agreed_monthly_fee,
                        subscription.currency
                      )}

                    </td>


                    {/* Billing cycle */}

                    <td className="px-5 py-4 capitalize">

                      {subscription.billing_cycle}

                    </td>


                    {/* RADIUS username */}

                    <td className="px-5 py-4 font-mono text-xs text-slate-600">

                      {subscription.radius_username}

                    </td>


                    {/* Subscription status */}

                    <td className="px-5 py-4">

                      <StatusBadge
                        status={subscription.status}
                      />

                    </td>


                    {/* Provisioning status */}

                    <td className="px-5 py-4">

                      <StatusBadge
                        status={subscription.provisioning_status}
                      />

                    </td>


                    {/* Action buttons */}

                    <td className="px-5 py-4">

                      <div className="flex items-center gap-2">

                        {/* View subscription */}

                        <button
                          type="button"
                          title="View subscription"
                          aria-label="View subscription"
                          onClick={() => setViewing(subscription)}
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                        >

                          <Eye size={18} />

                        </button>


                        {/* Edit subscription */}

                        {canCancel(subscription) && (

                          <button
                            type="button"
                            title="Edit subscription"
                            aria-label="Edit subscription"
                            disabled={cancelling !== null}
                            onClick={() => openEdit(subscription)}
                            className="rounded-lg p-2 text-blue-600 hover:bg-blue-50 disabled:opacity-50"
                          >

                            <Pencil size={18} />

                          </button>

                        )}


                        {/* Cancel subscription */}

                        {canCancel(subscription) && (

                          <button
                            type="button"
                            title="Cancel subscription"
                            aria-label="Cancel subscription"
                            disabled={cancelling !== null}
                            onClick={() => handleCancel(subscription)}
                            className="rounded-lg p-2 text-red-500 hover:bg-red-50 disabled:opacity-50"
                          >

                            {cancelling === subscription.id ? (

                              <LoaderCircle
                                size={18}
                                className="animate-spin"
                              />

                            ) : (

                              <XCircle size={18} />

                            )}

                          </button>

                        )}

                      </div>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}


        {/* Pagination */}

        {!loading && subscriptions.length > 0 && (

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-5">

            <p className="text-xs text-slate-500">

              Showing {pagination.from ?? 0}
              {'–'}
              {pagination.to ?? 0}
              {' of '}
              {pagination.total} subscriptions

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


      {/* Footer information */}

      <p className="text-xs text-slate-400">

        Subscription records are retained for billing and audit history.
        Network provisioning is managed separately.

      </p>

    </div>
  )
}