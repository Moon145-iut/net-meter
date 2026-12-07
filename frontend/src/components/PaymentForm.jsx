import { useEffect, useRef, useState } from 'react'

import {
  ArrowLeft,
  Wallet,
  Calculator,
  LoaderCircle,
  AlertCircle,
} from 'lucide-react'

import {
  getEligibleInvoices,
  previewPayment,
  recordPayment,
} from '../services/payments'

const paymentMethods = [
  { value: 'cash', label: 'Cash' },
  { value: 'bkash', label: 'bKash' },
  { value: 'nagad', label: 'Nagad' },
  { value: 'rocket', label: 'Rocket' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'card', label: 'Card' },
  { value: 'other', label: 'Other' },
]

const inputStyle =
  'mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500'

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
      response.data?.errors ?? {}
    ).flat().join(' ') ||
      response.data?.message ||
      'Invalid payment information.'
  }

  if (response?.status === 403) {
    return 'You do not have permission to record payments.'
  }

  if (response?.status === 401) {
    return 'Your login session has expired.'
  }

  if (response?.status === 419) {
    return 'Security session expired. Refresh the page.'
  }

  return 'Unable to complete the request.'
}

async function loadAllInvoices(signal) {
  const invoices = []
  let page = 1

  while (true) {
    const result = await getEligibleInvoices(
      {
        page,
        per_page: 100,
      },
      signal
    )

    if (
      !Array.isArray(result?.data) ||
      !Number.isInteger(result.last_page)
    ) {
      throw new Error('Invalid invoice response')
    }

    invoices.push(...result.data)

    if (page >= result.last_page) break

    page += 1
  }

  return invoices
}

export default function PaymentForm({
  onClose,
  onSuccess,
}) {
  const [invoices, setInvoices] = useState([])
  const [invoiceId, setInvoiceId] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('cash')
  const [reference, setReference] = useState('')
  const [cashReference] = useState(
    () => `CASH-${crypto.randomUUID()}`
  )
  const [notes, setNotes] = useState('')
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(true)
  const [calculating, setCalculating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [uncertain, setUncertain] = useState(false)
  const submitting = useRef(false)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function loadInvoices() {
      try {
        const result = await loadAllInvoices(
          controller.signal
        )

        if (active) {
          setInvoices(result)
        }
      } catch (err) {
        if (!active || controller.signal.aborted) return

        setLoadError(getErrorMessage(err))
      } finally {
        if (active) setLoading(false)
      }
    }

    loadInvoices()

    return () => {
      active = false
      controller.abort()
    }
  }, [])

  const selectedInvoice = invoices.find(
    item => String(item.id) === invoiceId
  )

  const currency = selectedInvoice?.currency ?? 'BDT'
  const busy = calculating || saving

  const validAmount =
    /^\d{1,10}(\.\d{1,2})?$/.test(amount) &&
    Number(amount) > 0 &&
    Number(amount) <=
      Number(selectedInvoice?.outstanding_amount ?? 0)

  const effectiveReference =
    method === 'cash'
      ? cashReference
      : reference.trim()

  const validReference =
    effectiveReference.length > 0 &&
    effectiveReference.length <= 150

  function handleInvoiceChange(event) {
    const id = event.target.value
    const invoice = invoices.find(
      item => String(item.id) === id
    )

    setInvoiceId(id)
    setAmount(
      invoice
        ? String(invoice.outstanding_amount)
        : ''
    )
    setPreview(null)
    setError('')
  }

  function handleAmountChange(event) {
    setAmount(event.target.value)
    setPreview(null)
    setError('')
  }

  async function calculatePayment() {
    if (
      !selectedInvoice ||
      !validAmount ||
      busy ||
      uncertain
    ) return

    setCalculating(true)
    setError('')
    setPreview(null)

    try {
      const result = await previewPayment({
        invoice_id: Number(invoiceId),
        amount,
      })

      if (
        !result ||
        Number(result.invoice_id) !== Number(invoiceId)
      ) {
        throw new Error('Invalid payment preview')
      }

      setPreview(result)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setCalculating(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (
      submitting.current ||
      busy ||
      uncertain ||
      !preview ||
      !validAmount ||
      !validReference ||
      Number(preview.invoice_id) !== Number(invoiceId) ||
      Number(preview.payment_amount) !== Number(amount)
    ) return

    const confirmed = window.confirm(
      `Confirm that you received ${
        formatMoney(amount, currency)
      } from ${
        selectedInvoice.customer_name
      }?`
    )

    if (!confirmed) return

    submitting.current = true
    setSaving(true)
    setError('')

    try {
      const response = await recordPayment({
        invoice_id: Number(invoiceId),
        amount,
        payment_method: method,
        transaction_reference: effectiveReference,
        notes: notes.trim() || null,
      })

      onSuccess(response)
    } catch (err) {
      const status = err.response?.status

      if (!status || status >= 500) {
        setUncertain(true)
        setError(
          'Payment result could not be confirmed. ' +
          'Check the payment directory for this reference ' +
          'before attempting another transaction.'
        )
      } else {
        setError(getErrorMessage(err))
        setPreview(null)
      }
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Record Payment
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Record verified customer payments against outstanding invoices.
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          disabled={busy}
          className="flex items-center gap-2 text-sm text-slate-600 disabled:opacity-50"
        >
          <ArrowLeft size={18} />
          Back to Payments
        </button>
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
          <LoaderCircle
            size={25}
            className="animate-spin text-blue-600"
          />
          Loading outstanding invoices...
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
        invoices.length === 0 && (
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-center gap-2 font-semibold text-amber-800">
            <AlertCircle size={20} />
            No outstanding invoices
          </div>
          <p className="mt-2 text-sm text-amber-700">
            No issued invoices currently require payment.
          </p>
        </div>
      )}

      {!loading &&
        !loadError &&
        invoices.length > 0 && (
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

          <fieldset
            disabled={busy || uncertain}
            className="space-y-6 disabled:opacity-70"
          >
            <div>
              <label
                htmlFor="payment-invoice"
                className="text-sm font-semibold text-slate-700"
              >
                Customer Invoice *
              </label>

              <select
                id="payment-invoice"
                value={invoiceId}
                onChange={handleInvoiceChange}
                required
                className={inputStyle}
              >
                <option value="">
                  Select an outstanding invoice
                </option>

                {invoices.map(invoice => (
                  <option
                    key={invoice.id}
                    value={invoice.id}
                  >
                    {invoice.customer_name}
                    {' — '}
                    {invoice.invoice_number}
                    {' — '}
                    {formatMoney(
                      invoice.outstanding_amount,
                      invoice.currency
                    )}
                  </option>
                ))}
              </select>
            </div>

            {selectedInvoice && (
              <div className="grid gap-4 rounded-xl bg-slate-50 p-5 sm:grid-cols-2 xl:grid-cols-3">
                {[
                  [
                    'Customer',
                    selectedInvoice.customer_name,
                  ],
                  [
                    'Invoice Number',
                    selectedInvoice.invoice_number,
                  ],
                  [
                    'Subscription',
                    selectedInvoice.subscription_code,
                  ],
                  [
                    'Invoice Total',
                    formatMoney(
                      selectedInvoice.total_amount,
                      currency
                    ),
                  ],
                  [
                    'Previously Paid',
                    formatMoney(
                      selectedInvoice.paid_amount,
                      currency
                    ),
                  ],
                  [
                    'Outstanding Balance',
                    formatMoney(
                      selectedInvoice.outstanding_amount,
                      currency
                    ),
                  ],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-xs text-slate-500">
                      {label}
                    </p>
                    <p className="mt-2 break-words text-sm font-semibold text-slate-800">
                      {value ?? '—'}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="payment-amount"
                  className="text-sm font-semibold text-slate-700"
                >
                  Payment Amount ({currency}) *
                </label>

                <input
                  id="payment-amount"
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  onChange={handleAmountChange}
                  disabled={!selectedInvoice}
                  required
                  placeholder="Enter payment amount"
                  className={inputStyle}
                />

                {selectedInvoice && (
                  <button
                    type="button"
                    onClick={() => {
                      setAmount(
                        String(
                          selectedInvoice.outstanding_amount
                        )
                      )
                      setPreview(null)
                      setError('')
                    }}
                    className="mt-2 text-xs font-medium text-blue-600 hover:underline"
                  >
                    Pay full outstanding balance
                  </button>
                )}

                {amount !== '' && !validAmount && (
                  <p className="mt-2 text-xs text-red-600">
                    Invalid amount or outstanding balance exceeded.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="payment-method"
                  className="text-sm font-semibold text-slate-700"
                >
                  Payment Method *
                </label>

                <select
                  id="payment-method"
                  value={method}
                  onChange={event => {
                    setMethod(event.target.value)
                    setReference('')
                    setError('')
                  }}
                  required
                  className={inputStyle}
                >
                  {paymentMethods.map(item => (
                    <option
                      key={item.value}
                      value={item.value}
                    >
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="payment-reference"
                className="text-sm font-semibold text-slate-700"
              >
                Transaction Reference *
              </label>

              <input
                id="payment-reference"
                type="text"
                value={effectiveReference}
                onChange={event =>
                  setReference(event.target.value)
                }
                readOnly={method === 'cash'}
                maxLength={150}
                required
                placeholder="Enter transaction ID or reference"
                className={inputStyle}
              />

              <p className="mt-2 text-xs text-slate-500">
                {method === 'cash'
                  ? 'Automatically generated internal cash transaction reference.'
                  : 'Enter the verified transaction reference from the payment provider.'}
              </p>
            </div>

            <div>
              <label
                htmlFor="payment-notes"
                className="text-sm font-semibold text-slate-700"
              >
                Payment Notes
              </label>

              <textarea
                id="payment-notes"
                value={notes}
                onChange={event =>
                  setNotes(event.target.value)
                }
                maxLength={2000}
                rows={3}
                placeholder="Optional payment notes"
                className={inputStyle}
              />
            </div>

            <button
              type="button"
              onClick={calculatePayment}
              disabled={!validAmount || busy}
              className="flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-medium text-blue-700 disabled:opacity-50"
            >
              {calculating
                ? <LoaderCircle size={18} className="animate-spin" />
                : <Calculator size={18} />}

              {calculating
                ? 'Calculating...'
                : 'Calculate Payment'}
            </button>
          </fieldset>

          {preview && (
            <section className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5">
              <h3 className="font-semibold text-slate-900">
                Payment Summary
              </h3>

              {[
                ['Invoice Total', preview.invoice_total],
                ['Previously Paid', preview.previous_paid_amount],
                ['Current Outstanding', preview.previous_outstanding],
                ['Payment Amount', preview.payment_amount],
                ['Total Paid After Payment', preview.new_paid_amount],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex justify-between gap-3 text-sm"
                >
                  <span className="text-slate-500">
                    {label}
                  </span>
                  <strong className="text-slate-800">
                    {formatMoney(
                      value,
                      preview.currency
                    )}
                  </strong>
                </div>
              ))}

              <div className="flex items-center justify-between border-t border-slate-200 pt-4">
                <span className="font-semibold text-slate-800">
                  Remaining Balance
                </span>
                <strong className="text-3xl text-blue-600">
                  {formatMoney(
                    preview.remaining_balance,
                    preview.currency
                  )}
                </strong>
              </div>

              <div className="h-3 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{
                    width: `${
                      Math.min(
                        100,
                        Number(preview.invoice_total) > 0
                          ? (
                              Number(preview.new_paid_amount) /
                              Number(preview.invoice_total)
                            ) * 100
                          : 0
                      )
                    }%`,
                  }}
                />
              </div>

              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">
                  Resulting Payment State
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    preview.payment_state === 'paid'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {preview.payment_state === 'paid'
                    ? 'Fully Paid'
                    : 'Partially Paid'}
                </span>
              </div>
            </section>
          )}

          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            Only record money that has actually been received.
            Confirming this payment creates a permanent
            financial transaction and audit record.
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-5">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="rounded-lg border border-slate-200 px-5 py-3 text-sm text-slate-600 disabled:opacity-50"
            >
              {uncertain ? 'Check Payment Directory' : 'Cancel'}
            </button>

            <button
              type="submit"
              disabled={
                !preview ||
                !validAmount ||
                !validReference ||
                busy ||
                uncertain
              }
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving
                ? <LoaderCircle size={18} className="animate-spin" />
                : <Wallet size={18} />}

              {saving
                ? 'Recording Payment...'
                : 'Confirm Payment'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
