import { useEffect, useRef, useState } from 'react'

import {
  AlertCircle,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  Pause,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react'

import {
  checkSubscriptionActivation,
  executeSubscriptionLifecycle,
  getLifecycleSubscriptions,
} from '../services/lifecycle'

const inputStyle =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 disabled:opacity-50'

const statusStyles = {
  pending: 'bg-amber-50 text-amber-700',
  active: 'bg-emerald-50 text-emerald-700',
  suspended: 'bg-red-50 text-red-700',
  cancelled: 'bg-slate-100 text-slate-600',
  expired: 'bg-slate-100 text-slate-600',
  provisioned: 'bg-emerald-50 text-emerald-700',
  failed: 'bg-red-50 text-red-700',
  deprovisioned: 'bg-slate-100 text-slate-600',
}

function StatusBadge({ status }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
        statusStyles[status] ?? 'bg-slate-100 text-slate-600'
      }`}
    >
      {status ?? 'Unknown'}
    </span>
  )
}

function formatMoney(amount, currency = 'BDT') {
  if (amount == null) return '—'

  return new Intl.NumberFormat('en-BD', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(Number(amount))
}

function getErrorMessage(error) {
  if (error.response?.status === 422) {
    return Object.values(
      error.response.data?.errors ?? {}
    ).flat().join(' ')
      || error.response.data?.message
      || 'Operation rejected.'
  }

  if (error.response?.status === 403) {
    return 'You do not have permission to manage subscriptions.'
  }

  if (error.response?.status === 401) {
    return 'Your login session has expired.'
  }

  if (error.response?.status === 419) {
    return 'Security session expired. Refresh the page.'
  }

  return 'Unable to complete the request.'
}

function Information({ label, value }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 break-all text-sm font-semibold text-slate-800">
        {value ?? '—'}
      </p>
    </div>
  )
}

export default function SubscriptionLifecycle({ onChanged }) {
  const [records, setRecords] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [enabled, setEnabled] = useState(false)
  const [inspection, setInspection] = useState(null)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(true)
  const [checking, setChecking] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [revision, setRevision] = useState(0)
  const submitting = useRef(false)

  const selected = records.find(
    item => String(item.id) === selectedId
  )
  const busy = loading || checking || saving
  const validPassword =
    /^[!-~]{16,64}$/.test(password)
    && password === confirmPassword

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function loadRecords() {
      try {
        const result = await getLifecycleSubscriptions(
          {
            page,
            search: search || undefined,
          },
          controller.signal
        )

        if (!Array.isArray(result?.data)) {
          throw new Error('Invalid lifecycle response')
        }

        if (!active) return

        setRecords(result.data)
        setLastPage(result.last_page ?? 1)
        setEnabled(result.lifecycle_enabled === true)
      } catch (requestError) {
        if (!active || controller.signal.aborted) return

        setRecords([])
        setEnabled(false)
        setError(getErrorMessage(requestError))
      } finally {
        if (active) setLoading(false)
      }
    }

    loadRecords()

    return () => {
      active = false
      controller.abort()
    }
  }, [page, search, revision])

  function clearSelection() {
    setSelectedId('')
    setInspection(null)
    setPassword('')
    setConfirmPassword('')
    setReason('')
  }

  function refresh() {
    clearSelection()
    setError('')
    setLoading(true)
    setRevision(value => value + 1)
  }

  function selectSubscription(event) {
    setSelectedId(event.target.value)
    setInspection(null)
    setPassword('')
    setConfirmPassword('')
    setReason('')
    setError('')
    setSuccess('')
  }

  function submitSearch(event) {
    event.preventDefault()
    clearSelection()
    setPage(1)
    setSearch(searchInput.trim())
    setLoading(true)
  }

  function changePage(nextPage) {
    if (
      nextPage < 1
      || nextPage > lastPage
      || nextPage === page
    ) {
      return
    }

    clearSelection()
    setLoading(true)
    setPage(nextPage)
  }

  async function checkActivation() {
    if (!selected || busy) return

    setChecking(true)
    setError('')
    setInspection(null)

    try {
      const result =
        await checkSubscriptionActivation(selected.id)
      setInspection(result)
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setChecking(false)
    }
  }

  async function execute(action) {
    if (
      !selected
      || !enabled
      || busy
      || submitting.current
    ) {
      return
    }

    if (action === 'activate') {
      if (!inspection?.ready_for_provisioning || !validPassword) {
        return
      }
    } else if (!reason.trim()) {
      setError('Please enter a reason for this operation.')
      return
    }

    const confirmation = action === 'cancel'
      ? 'Cancel this subscription permanently? Existing financial records will be preserved.'
      : `${action.toUpperCase()} subscription ${selected.subscription_code}?`

    if (!window.confirm(confirmation)) return

    submitting.current = true
    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const response = await executeSubscriptionLifecycle(
        selected.id,
        {
          action,
          ...(action === 'activate' ? { password } : {}),
          reason: reason.trim() || null,
        }
      )

      setSuccess(
        response.message || 'Lifecycle operation completed.'
      )
      refresh()
      onChanged?.()
    } catch (requestError) {
      setPassword('')
      setConfirmPassword('')
      setInspection(null)

      if (
        !requestError.response
        || requestError.response.status >= 500
      ) {
        clearSelection()
        setLoading(true)
        setRevision(value => value + 1)
        setError(
          'Operation result could not be confirmed. Verify the refreshed subscription state before retrying.'
        )
      } else {
        setError(getErrorMessage(requestError))
      }
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }

  return (
    <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          Subscriber Lifecycle Management
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Manage authentication and subscriber service.
        </p>
      </div>

      {!enabled && !loading && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertCircle size={20} className="shrink-0" />
          <div>
            <p className="font-semibold">
              Lifecycle operations disabled
            </p>
            <p className="mt-1">
              Enable RADIUS lifecycle operations only after completing database and authentication checks.
            </p>
          </div>
        </div>
      )}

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

      <div className="flex flex-wrap gap-3">
        <form
          onSubmit={submitSearch}
          className="flex flex-1 flex-wrap gap-2"
        >
          <div className="flex min-w-48 flex-1 items-center gap-2 rounded-lg border border-slate-300 px-3">
            <Search size={17} className="text-slate-400" />
            <input
              type="search"
              aria-label="Search lifecycle subscriptions"
              value={searchInput}
              onChange={event => setSearchInput(event.target.value)}
              maxLength={100}
              disabled={busy}
              placeholder="Customer, subscription, username..."
              className="w-full py-3 text-sm outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            Search
          </button>
        </form>

        <button
          type="button"
          onClick={refresh}
          disabled={busy}
          className="flex items-center gap-2 rounded-lg border px-4 py-2 text-sm disabled:opacity-50"
        >
          <RefreshCw
            size={17}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-3 py-8 text-slate-500">
          <LoaderCircle
            size={24}
            className="animate-spin text-blue-600"
          />
          Loading subscriptions...
        </div>
      ) : (
        <div>
          <label
            htmlFor="lifecycle-subscription"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Select Subscription
          </label>
          <select
            id="lifecycle-subscription"
            value={selectedId}
            onChange={selectSubscription}
            disabled={busy}
            className={inputStyle}
          >
            <option value="">Select a customer subscription</option>
            {records.map(item => (
              <option key={item.id} value={item.id}>
                {item.customer?.full_name ?? 'Customer'}
                {' — '}
                {item.subscription_code}
                {' — '}
                {item.status}
              </option>
            ))}
          </select>

          <div className="mt-3 flex items-center justify-end gap-3">
            <button
              type="button"
              aria-label="Previous lifecycle page"
              disabled={busy || page <= 1}
              onClick={() => changePage(page - 1)}
              className="rounded-lg border p-2 disabled:opacity-30"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="text-xs text-slate-500">
              Page {page} of {lastPage}
            </span>
            <button
              type="button"
              aria-label="Next lifecycle page"
              disabled={busy || page >= lastPage}
              onClick={() => changePage(page + 1)}
              className="rounded-lg border p-2 disabled:opacity-30"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      )}

      {selected && !loading && (
        <div className="space-y-5 rounded-xl border border-slate-200 bg-slate-50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-slate-900">
                {selected.customer?.full_name ?? 'Customer'}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {selected.subscription_code}
              </p>
            </div>
            <StatusBadge status={selected.status} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Information
              label="RADIUS Username"
              value={selected.radius_username}
            />
            <Information
              label="RADIUS Group"
              value={selected.radius_group}
            />
            <Information
              label="Provisioning Status"
              value={<StatusBadge status={selected.provisioning_status} />}
            />
            <Information
              label="Activation Date"
              value={selected.activation_date}
            />
            <Information
              label="Next Billing Date"
              value={selected.next_billing_date}
            />
            <Information
              label="End Date"
              value={selected.end_date}
            />
          </div>

          {selected.status === 'pending' && (
            <div className="space-y-4 border-t border-slate-200 pt-5">
              <button
                type="button"
                onClick={checkActivation}
                disabled={busy}
                className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-medium text-white disabled:opacity-50"
              >
                {checking
                  ? <LoaderCircle size={18} className="animate-spin" />
                  : <ShieldCheck size={18} />}
                {checking
                  ? 'Checking...'
                  : 'Check Activation Eligibility'}
              </button>

              {inspection && (
                <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
                  <div
                    className={`flex items-center gap-2 font-semibold ${
                      inspection.ready_for_provisioning
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {inspection.ready_for_provisioning
                      ? <CheckCircle size={20} />
                      : <AlertCircle size={20} />}
                    {inspection.reason}
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Information
                      label="Initial Invoice"
                      value={formatMoney(
                        inspection.invoice_total,
                        inspection.currency
                      )}
                    />
                    <Information
                      label="Amount Paid"
                      value={formatMoney(
                        inspection.paid_amount,
                        inspection.currency
                      )}
                    />
                    <Information
                      label="Outstanding"
                      value={formatMoney(
                        inspection.outstanding_amount,
                        inspection.currency
                      )}
                    />
                  </div>
                  <Information
                    label="Proposed Next Billing Date"
                    value={inspection.next_billing_date}
                  />
                </div>
              )}

              {inspection?.ready_for_provisioning && (
                <div className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label
                        htmlFor="radius-password"
                        className="mb-2 block text-sm font-semibold text-slate-700"
                      >
                        New RADIUS Password
                      </label>
                      <input
                        id="radius-password"
                        type="password"
                        autoComplete="new-password"
                        value={password}
                        onChange={event => setPassword(event.target.value)}
                        maxLength={64}
                        disabled={busy || !enabled}
                        className={inputStyle}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="radius-confirm"
                        className="mb-2 block text-sm font-semibold text-slate-700"
                      >
                        Confirm Password
                      </label>
                      <input
                        id="radius-confirm"
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={event =>
                          setConfirmPassword(event.target.value)
                        }
                        maxLength={64}
                        disabled={busy || !enabled}
                        className={inputStyle}
                      />
                    </div>
                  </div>
                  <p className="text-xs text-slate-500">
                    Use 16–64 printable characters without spaces. Do not reuse the ERP administrator password.
                  </p>
                  <button
                    type="button"
                    disabled={busy || !enabled || !validPassword}
                    onClick={() => execute('activate')}
                    className="flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-40"
                  >
                    {saving
                      ? <LoaderCircle size={18} className="animate-spin" />
                      : <Play size={18} />}
                    Activate &amp; Provision RADIUS
                  </button>
                </div>
              )}
            </div>
          )}

          {['pending', 'active', 'suspended'].includes(selected.status) && (
            <div className="space-y-4 border-t border-slate-200 pt-5">
              <div>
                <label
                  htmlFor="lifecycle-reason"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Reason for Service Change
                </label>
                <textarea
                  id="lifecycle-reason"
                  rows={3}
                  maxLength={500}
                  value={reason}
                  onChange={event => setReason(event.target.value)}
                  disabled={busy || !enabled}
                  placeholder="Enter the reason for suspension, reactivation or cancellation"
                  className={inputStyle}
                />
              </div>

              <div className="flex flex-wrap gap-3">
                {selected.status === 'active' && (
                  <button
                    type="button"
                    disabled={busy || !enabled || !reason.trim()}
                    onClick={() => execute('suspend')}
                    className="flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-3 text-sm font-medium text-white disabled:opacity-40"
                  >
                    <Pause size={18} />
                    Suspend Service
                  </button>
                )}
                {selected.status === 'suspended' && (
                  <button
                    type="button"
                    disabled={busy || !enabled || !reason.trim()}
                    onClick={() => execute('reactivate')}
                    className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-medium text-white disabled:opacity-40"
                  >
                    <Play size={18} />
                    Reactivate Service
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy || !enabled || !reason.trim()}
                  onClick={() => execute('cancel')}
                  className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-3 text-sm font-medium text-white disabled:opacity-40"
                >
                  <XCircle size={18} />
                  Cancel Subscription
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
