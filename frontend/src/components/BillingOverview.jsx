import { useEffect, useState } from 'react'

import {
  Calendar,
  CalendarClock,
  Clock,
  Users,
  Layers,
  AlertCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  LoaderCircle,
} from 'lucide-react'

import {
  getBillingOverview,
} from '../services/billing'

const statCards = [
  {
    key: 'total_subscriptions',
    label: 'Total Subscriptions',
    icon: Layers,
    color: 'text-blue-600',
  },
  {
    key: 'active_subscriptions',
    label: 'Active Subscriptions',
    icon: Users,
    color: 'text-emerald-600',
  },
  {
    key: 'billing_date_due',
    label: 'Billing Date Due',
    icon: Calendar,
    color: 'text-amber-600',
  },
  {
    key: 'upcoming_billing',
    label: 'Upcoming (7 Days)',
    icon: CalendarClock,
    color: 'text-purple-600',
  },
  {
    key: 'missing_billing_date',
    label: 'Missing Billing Date',
    icon: AlertCircle,
    color: 'text-red-600',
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

function StatCard({
  label,
  value,
  icon: Icon,
  color,
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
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

function BillingDashboard() {
  const [records, setRecords] = useState([])
  const [summary, setSummary] = useState({})
  const [scheduler, setScheduler] = useState(null)
  const [inspectionDate, setInspectionDate] = useState('')
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshCount, setRefreshCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function loadBilling() {
      try {
        const result = await getBillingOverview(
          {
            page,
            per_page: 15,
          },
          controller.signal
        )

        if (!Array.isArray(result?.data)) {
          throw new Error(
            'Invalid billing overview response'
          )
        }

        if (!active) return

        setRecords(result.data)
        setSummary(result.summary ?? {})
        setScheduler(result.scheduler ?? null)
        setInspectionDate(
          result.inspection_date ?? ''
        )
        setLastPage(result.last_page ?? 1)
        setError('')
      } catch (err) {
        if (!active || controller.signal.aborted) return

        setRecords([])
        setSummary({})
        setScheduler(null)
        setError(
          err.response?.status === 403
            ? 'You do not have permission to view billing information.'
            : 'Unable to retrieve billing information.'
        )
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadBilling()

    return () => {
      active = false
      controller.abort()
    }
  }, [page, refreshCount])

  function refresh() {
    setLoading(true)
    setError('')
    setRefreshCount(value => value + 1)
  }

  function changePage(nextPage) {
    if (
      nextPage < 1 ||
      nextPage > lastPage
    ) return

    setLoading(true)
    setPage(nextPage)
  }

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <Clock size={25} />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">
                Automatic Billing Configuration
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Daily at {scheduler?.schedule_time ?? '—'}
                {' · '}
                {scheduler?.timezone ?? '—'}
              </p>
            </div>
          </div>

          {scheduler && !loading && (
            <span
              className={`rounded-full px-4 py-2 text-xs font-semibold ${
                scheduler.automatic_enabled
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              {scheduler.automatic_enabled
                ? 'Automatic Billing Enabled'
                : 'Dry Run Mode'}
            </span>
          )}
        </div>

        <p className="mt-4 text-xs text-slate-400">
          This displays the configured billing mode,
          not the scheduler process health.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {statCards.map(card => (
          <StatCard
            key={card.key}
            label={card.label}
            value={
              loading
                ? '—'
                : summary[card.key] ?? '—'
            }
            icon={card.icon}
            color={card.color}
          />
        ))}
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">
              Subscription Billing Schedule
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Inspection date: {inspectionDate || '—'}
            </p>
          </div>

          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 disabled:opacity-50"
          >
            <RefreshCw
              size={17}
              className={loading ? 'animate-spin' : ''}
            />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
            <LoaderCircle
              size={25}
              className="animate-spin text-blue-600"
            />
            Inspecting billing schedule...
          </div>
        ) : records.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">
            {error
              ? 'Billing records unavailable.'
              : 'No subscriptions found.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-4">Subscription</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Monthly Fee</th>
                  <th className="p-4">Billing Cycle</th>
                  <th className="p-4">Next Billing</th>
                  <th className="p-4">Estimated Invoice</th>
                  <th className="p-4">Eligibility</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map(record => (
                  <tr
                    key={record.id}
                    className="hover:bg-slate-50"
                  >
                    <td className="p-4">
                      <p className="font-medium text-slate-900">
                        {record.subscription_code}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {record.customer_name ?? 'Unknown customer'}
                      </p>
                    </td>
                    <td className="p-4 capitalize">
                      {record.status}
                    </td>
                    <td className="p-4 font-medium">
                      {formatMoney(
                        record.monthly_fee,
                        record.currency
                      )}
                    </td>
                    <td className="p-4 capitalize">
                      {record.billing_cycle}
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      {record.next_billing_date ?? 'Not initialized'}
                    </td>
                    <td className="p-4 font-medium">
                      {formatMoney(
                        record.estimated_invoice,
                        record.currency
                      )}
                    </td>
                    <td className="p-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          record.eligible
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {record.eligible
                          ? 'Ready'
                          : 'Skipped'}
                      </span>
                      <p className="mt-2 max-w-xs text-xs text-slate-500">
                        {record.reason}
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && (
          <div className="flex items-center justify-end gap-3 border-t border-slate-200 p-4">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => changePage(page - 1)}
              className="rounded-lg border p-2 disabled:opacity-30"
              aria-label="Previous page"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="text-sm text-slate-600">
              Page {page} of {lastPage}
            </span>
            <button
              type="button"
              disabled={page >= lastPage}
              onClick={() => changePage(page + 1)}
              className="rounded-lg border p-2 disabled:opacity-30"
              aria-label="Next page"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </section>

      <p className="text-xs text-slate-500">
        Billing-date statistics do not guarantee invoice eligibility.
        The billing engine performs additional validation.
        This dashboard is read-only and does not generate invoices.
      </p>
    </div>
  )
}

export default function BillingOverview() {
  const [expanded, setExpanded] = useState(false)

  return (
    <section className="space-y-4">
      <button
        type="button"
        onClick={() => setExpanded(value => !value)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-5 text-left shadow-sm hover:bg-slate-50"
      >
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-blue-50 p-3 text-blue-600">
            <CalendarClock size={24} />
          </div>
          <div>
            <h2 className="font-semibold text-slate-900">
              Recurring Billing Overview
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Monitor upcoming invoices and automated billing.
            </p>
          </div>
        </div>

        {expanded
          ? <ChevronUp size={20} />
          : <ChevronDown size={20} />}
      </button>

      {expanded && <BillingDashboard />}
    </section>
  )
}
