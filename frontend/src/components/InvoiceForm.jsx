import { useEffect, useRef, useState } from 'react'

import {
  ArrowLeft,
  Receipt,
  Calculator,
  LoaderCircle,
  AlertCircle,
} from 'lucide-react'

import {
  getEligibleSubscriptions,
  previewInvoice,
  generateInvoice,
} from '../services/invoices'

const inputStyle =
  'mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500'

function localDate(offset = 0) {
  const date = new Date()

  date.setDate(date.getDate() + offset)

  return new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10)
}

function formatMoney(amount, currency = 'BDT') {
  return new Intl.NumberFormat('en-BD', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(Number(amount ?? 0))
}

function getErrorMessage(error) {
  const response = error.response

  if (response?.status === 422) {
    return Object.values(
      response.data.errors ?? {}
    ).flat().join(' ') ||
      response.data.message ||
      'Validation failed.'
  }

  if (response?.status === 403) {
    return 'You do not have permission to generate invoices.'
  }

  if (response?.status === 401) {
    return 'Your login session has expired.'
  }

  if (response?.status === 419) {
    return 'Security session expired. Refresh and try again.'
  }

  return 'Request failed. Please check the application and try again.'
}

export default function InvoiceForm({
  onClose,
  onSuccess,
}) {
  const [subscriptions, setSubscriptions] = useState([])
  const [subscriptionId, setSubscriptionId] = useState('')
  const [dueDate, setDueDate] = useState(localDate(7))
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const submitting = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function loadSubscriptions() {
      try {
        const result = await getEligibleSubscriptions(
          controller.signal
        )

        if (!active) return

        setSubscriptions(result)
      } catch (err) {
        if (!active || controller.signal.aborted) return

        setLoadError(getErrorMessage(err))
      } finally {
        if (active) setLoading(false)
      }
    }

    loadSubscriptions()

    return () => {
      active = false
      controller.abort()
    }
  }, [])

  const selectedSubscription = subscriptions.find(
    item => String(item.id) === subscriptionId
  )

  function changeSubscription(event) {
    setSubscriptionId(event.target.value)
    setPreview(null)
    setError('')
  }

  async function handlePreview() {
    if (
      !selectedSubscription ||
      previewLoading ||
      saving
    ) return

    setPreviewLoading(true)
    setError('')
    setPreview(null)

    try {
      const result = await previewInvoice({
        subscription_id: Number(subscriptionId),
        include_installation: true,
      })

      if (!Array.isArray(result?.items)) {
        throw new Error('Invalid invoice preview')
      }

      setPreview(result)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setPreviewLoading(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (
      submitting.current ||
      previewLoading ||
      !preview ||
      Number(preview.subscription_id) !==
        Number(subscriptionId)
    ) return

    const confirmed = window.confirm(
      `Generate invoice for ${
        selectedSubscription?.customer?.full_name ?? 'customer'
      } with a previewed total of ${
        formatMoney(preview.total, preview.currency)
      }?`
    )

    if (!confirmed) return

    submitting.current = true
    setSaving(true)
    setError('')

    try {
      const response = await generateInvoice({
        subscription_id: Number(subscriptionId),
        due_date: dueDate,
      })

      onSuccess(response)
    } catch (err) {
      setError(
        err.response
          ? getErrorMessage(err)
          : 'Invoice generation could not be confirmed. Check the invoice directory before retrying.'
      )
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }

  const busy = saving || previewLoading

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Generate Invoice
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Create an initial invoice for a customer subscription.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="flex items-center gap-2 text-sm text-slate-600 disabled:opacity-50"
        >
          <ArrowLeft size={18} />
          Back to Invoices
        </button>
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
          <LoaderCircle
            size={24}
            className="animate-spin text-blue-600"
          />
          Loading eligible subscriptions...
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-700"
        >
          {loadError}
        </div>
      )}

      {!loading &&
        !loadError &&
        subscriptions.length === 0 && (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-center gap-2 font-semibold text-amber-800">
            <AlertCircle size={20} />
            No eligible subscriptions
          </div>
          <p className="mt-2 text-sm text-amber-700">
            All existing subscriptions may already have invoices
            or may not be eligible for initial billing.
            Create a new subscription before generating another
            initial invoice.
          </p>
        </div>
      )}

      {!loading &&
        !loadError &&
        subscriptions.length > 0 && (
        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-6"
        >
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="invoice-subscription"
              className="text-sm font-semibold text-slate-700"
            >
              Customer Subscription *
            </label>

            <select
              id="invoice-subscription"
              value={subscriptionId}
              onChange={changeSubscription}
              disabled={busy}
              required
              className={inputStyle}
            >
              <option value="">
                Select an eligible subscription
              </option>

              {subscriptions.map(subscription => (
                <option
                  key={subscription.id}
                  value={subscription.id}
                >
                  {subscription.customer?.full_name ?? 'Customer'}
                  {' — '}
                  {subscription.internet_plan?.name ?? 'Internet Plan'}
                  {' — '}
                  {subscription.subscription_code}
                </option>
              ))}
            </select>
          </div>

          {selectedSubscription && (
            <div className="grid gap-4 rounded-xl bg-slate-50 p-5 sm:grid-cols-2 xl:grid-cols-3">
              {[
                [
                  'Subscription Code',
                  selectedSubscription.subscription_code,
                ],
                [
                  'Customer',
                  selectedSubscription.customer?.full_name,
                ],
                [
                  'Internet Plan',
                  selectedSubscription.internet_plan?.name,
                ],
                [
                  'Agreed Monthly Fee',
                  formatMoney(
                    selectedSubscription.agreed_monthly_fee,
                    selectedSubscription.currency
                  ),
                ],
                [
                  'Installation Fee',
                  formatMoney(
                    selectedSubscription.installation_fee,
                    selectedSubscription.currency
                  ),
                ],
                [
                  'Billing Cycle',
                  selectedSubscription.billing_cycle,
                ],
              ].map(([label, value]) => (
                <div key={label}>
                  <p className="text-xs text-slate-500">
                    {label}
                  </p>
                  <p className="mt-1 break-words text-sm font-semibold capitalize text-slate-800">
                    {value ?? '—'}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div>
            <label
              htmlFor="invoice-due-date"
              className="text-sm font-semibold text-slate-700"
            >
              Payment Due Date *
            </label>

            <input
              id="invoice-due-date"
              type="date"
              value={dueDate}
              min={localDate()}
              onChange={event =>
                setDueDate(event.target.value)
              }
              required
              disabled={busy}
              className={inputStyle}
            />

            <p className="mt-2 text-xs text-slate-500">
              The default payment deadline is seven days from today.
            </p>
          </div>

          <button
            type="button"
            disabled={!subscriptionId || busy}
            onClick={handlePreview}
            className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-50"
          >
            {previewLoading
              ? <LoaderCircle size={18} className="animate-spin" />
              : <Calculator size={18} />}

            {previewLoading
              ? 'Calculating...'
              : 'Calculate Invoice'}
          </button>

          {preview && (
            <section className="overflow-hidden rounded-xl border border-slate-200">
              <div className="border-b border-slate-200 bg-slate-50 p-5">
                <h3 className="font-semibold text-slate-900">
                  Invoice Preview
                </h3>
                <p className="mt-1 text-sm capitalize text-slate-500">
                  {preview.billing_cycle} billing
                  {' — '}
                  {preview.billing_months} month(s)
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="p-4">Description</th>
                      <th className="p-4 text-right">Qty</th>
                      <th className="p-4 text-right">Unit Price</th>
                      <th className="p-4 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {preview.items.map((item, index) => (
                      <tr key={index}>
                        <td className="p-4">
                          {item.description}
                        </td>
                        <td className="p-4 text-right">
                          {item.quantity}
                        </td>
                        <td className="p-4 text-right">
                          {formatMoney(
                            item.unit_price,
                            preview.currency
                          )}
                        </td>
                        <td className="p-4 text-right font-medium">
                          {formatMoney(
                            item.amount,
                            preview.currency
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3 border-t border-slate-200 bg-slate-50 p-5">
                {[
                  ['Subtotal', preview.subtotal],
                  ['Discount', preview.discount],
                  ['Tax', preview.tax],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex justify-between text-sm"
                  >
                    <span className="text-slate-500">
                      {label}
                    </span>
                    <strong>
                      {formatMoney(
                        value,
                        preview.currency
                      )}
                    </strong>
                  </div>
                ))}

                <div className="flex items-center justify-between border-t border-slate-200 pt-4">
                  <span className="font-semibold text-slate-800">
                    Total Invoice Amount
                  </span>
                  <strong className="text-3xl text-blue-600">
                    {formatMoney(
                      preview.total,
                      preview.currency
                    )}
                  </strong>
                </div>

                <p className="text-xs text-slate-500">
                  Eligibility and final pricing are rechecked by the backend.
                </p>
              </div>
            </section>
          )}

          <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-5">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="rounded-lg border border-slate-200 px-5 py-3 text-sm text-slate-600"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!preview || busy || !dueDate}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving
                ? <LoaderCircle size={18} className="animate-spin" />
                : <Receipt size={18} />}

              {saving
                ? 'Generating...'
                : 'Generate Invoice'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
