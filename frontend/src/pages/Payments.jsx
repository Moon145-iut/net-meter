import { useEffect, useState } from 'react'

import {
  Wallet,
  CheckCircle,
  Clock,
  RefreshCw,
  Search,
  LoaderCircle,
  ChevronLeft,
  ChevronRight,
  Receipt,
  Printer,
} from 'lucide-react'

import { getPayments } from '../services/payments'
import { useAuth } from '../context/AuthContext'
import PaymentForm from '../components/PaymentForm'
import PaymentReceipt from '../components/PaymentReceipt'

const statCards = [
  {
    key: 'total',
    label: 'Total Payments',
    icon: Wallet,
    color: 'text-blue-600',
  },
  {
    key: 'completed',
    label: 'Completed Payments',
    icon: CheckCircle,
    color: 'text-emerald-600',
  },
  {
    key: 'other',
    label: 'Other Transactions',
    icon: Clock,
    color: 'text-amber-600',
  },
]

function formatMoney(amount, currency = 'BDT') {
  if (amount == null) return '—'

  return new Intl.NumberFormat('en-BD', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(Number(amount))
}

function StatusBadge({ status }) {
  const styles = {
    completed: 'bg-emerald-50 text-emerald-700',
    pending: 'bg-amber-50 text-amber-700',
    failed: 'bg-red-50 text-red-700',
    refunded: 'bg-purple-50 text-purple-700',
  }

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
        styles[status] ??
        'bg-slate-100 text-slate-600'
      }`}
    >
      {status || 'Unknown'}
    </span>
  )
}

function StatCard({ label, value, icon: Icon, color }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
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

export default function Payments() {
  const { hasPermission } = useAuth()

  const canRecord = hasPermission('payments.record')

  const [showPaymentForm, setShowPaymentForm] =
    useState(false)

  const [success, setSuccess] = useState('')
  const [selectedReceiptId, setSelectedReceiptId] =
    useState(null)

  const [payments, setPayments] = useState([])
  const [summary, setSummary] = useState({})
  const [statuses, setStatuses] = useState([])

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')

  const [page, setPage] = useState(1)

  const [pagination, setPagination] = useState({
    total: 0,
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

    async function loadPayments() {
      try {
        const params = {
          page,
          per_page: 15,
        }

        if (search) params.search = search
        if (status) params.status = status

        const result = await getPayments(
          params,
          controller.signal
        )

        if (!Array.isArray(result?.data)) {
          throw new Error('Invalid payment API response')
        }

        if (!active) return

        if (page > result.last_page) {
          active = false
          setPage(result.last_page)
          return
        }

        setPayments(result.data)
        setSummary(result.summary ?? {})
        setStatuses(result.statuses ?? [])

        setPagination({
          total: result.total,
          last_page: result.last_page,
          from: result.from,
          to: result.to,
        })

        setError('')
      } catch (err) {
        if (!active || controller.signal.aborted) return

        setPayments([])
        setSummary({})

        setError(
          err.response?.status === 403
            ? 'You do not have permission to view payments.'
            : 'Unable to retrieve payment transactions.'
        )
      } finally {
        if (active) setLoading(false)
      }
    }

    loadPayments()

    return () => {
      active = false
      controller.abort()
    }
  }, [page, search, status, refreshCount])

  function refresh() {
    setLoading(true)
    setError('')
    setRefreshCount(value => value + 1)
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

  function changePage(nextPage) {
    if (
      nextPage < 1 ||
      nextPage > pagination.last_page ||
      nextPage === page
    ) return

    setLoading(true)
    setPage(nextPage)
  }

  function handlePaymentRecorded(response) {
    setShowPaymentForm(false)

    setSuccess(
      response.message ||
      'Payment recorded successfully.'
    )

    setSearchInput('')
    setSearch('')
    setStatus('')
    setPage(1)

    refresh()

    if (response.data?.id) {
      setSelectedReceiptId(response.data.id)
    }
  }

  if (showPaymentForm && canRecord) {
    return (
      <PaymentForm
        onClose={() => {
          setShowPaymentForm(false)
          refresh()
        }}
        onSuccess={handlePaymentRecorded}
      />
    )
  }

  return (
    <div className="space-y-6">
      {selectedReceiptId !== null && (
        <PaymentReceipt
          key={selectedReceiptId}
          paymentId={selectedReceiptId}
          onClose={() => setSelectedReceiptId(null)}
        />
      )}

      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Financial Management
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">
            Payments
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor customer payment transactions and collections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 disabled:opacity-50"
          >
            <RefreshCw
              size={17}
              className={loading ? 'animate-spin' : ''}
            />
            Refresh
          </button>

          {canRecord && (
            <button
              type="button"
              onClick={() => setShowPaymentForm(true)}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Wallet size={18} />
              Record Payment
            </button>
          )}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {statCards.map(card => (
          <StatCard
            key={card.key}
            label={card.label}
            icon={card.icon}
            color={card.color}
            value={
              loading || summary[card.key] == null
                ? '—'
                : summary[card.key]
            }
          />
        ))}
      </section>

      {success && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
        >
          {success}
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

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-5">
          <h2 className="text-lg font-semibold text-slate-900">
            Payment Transactions
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Browse customer payments and associated invoices.
          </p>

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
                  value={searchInput}
                  maxLength={150}
                  aria-label="Search payments"
                  onChange={event =>
                    setSearchInput(event.target.value)
                  }
                  placeholder="Invoice, customer, subscription..."
                  className="w-64 py-2.5 text-sm outline-none"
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
              value={status}
              aria-label="Payment status"
              onChange={event => {
                setStatus(event.target.value)
                setPage(1)
                refresh()
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All Statuses</option>
              {statuses.map(item => (
                <option key={item} value={item}>
                  {item.charAt(0).toUpperCase() + item.slice(1)}
                </option>
              ))}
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
              Loading payment transactions...
            </p>
          </div>
        ) : payments.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-20">
            <Wallet
              size={42}
              className="text-slate-300"
            />
            <p className="font-medium text-slate-700">
              {error
                ? 'Payment records unavailable'
                : 'No payments found'}
            </p>
            {!error && (
              <p className="text-sm text-slate-500">
                Recorded customer payments will appear here.
              </p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-4">Payment ID</th>
                  <th className="px-5 py-4">Customer</th>
                  <th className="px-5 py-4">Invoice</th>
                  <th className="px-5 py-4">Subscription</th>
                  <th className="px-5 py-4">Amount</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map(payment => (
                  <tr
                    key={payment.id}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 font-medium text-slate-800">
                        <Wallet
                          size={16}
                          className="text-blue-600"
                        />
                        {payment.payment_number ?? `#${payment.id}`}
                      </div>
                      <p className="mt-1 text-xs capitalize text-slate-500">
                        {payment.payment_method?.replaceAll('_', ' ') ?? '—'}
                      </p>
                      <p className="mt-1 max-w-xs break-all whitespace-normal text-xs text-slate-400">
                        {payment.transaction_reference ?? '—'}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium text-slate-900">
                        {payment.customer_name}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {payment.customer_code}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2 text-slate-600">
                        <Receipt size={16} />
                        {payment.invoice_number}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-600">
                      {payment.subscription_code}
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-900">
                      {formatMoney(
                        payment.amount,
                        payment.currency
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={payment.status} />
                    </td>
                    <td className="px-5 py-4">
                      {payment.status === 'completed' ? (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedReceiptId(payment.id)
                          }
                          title="View payment receipt"
                          aria-label={`View receipt for ${payment.payment_number}`}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50"
                        >
                          <Printer size={17} />
                          Receipt
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">
                          Unavailable
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && payments.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-5">
            <p className="text-xs text-slate-500">
              Showing {pagination.from ?? 0}
              {'–'}
              {pagination.to ?? 0}
              {' of '}
              {pagination.total} payments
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
        Payment records are retained for financial reconciliation
        and audit history.
      </p>
    </div>
  )
}
