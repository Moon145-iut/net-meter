import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import {
  Network,
  Printer,
  CheckCircle,
  ArrowLeft,
  LoaderCircle,
  AlertCircle,
} from 'lucide-react'

import {
  getPaymentReceipt,
} from '../services/payments'

function formatMoney(amount, currency = 'BDT') {
  if (amount == null) return '—'

  return new Intl.NumberFormat('en-BD', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(Number(amount))
}

function formatDate(value) {
  if (!value) return '—'

  return new Date(value).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Dhaka',
  })
}

const methodLabels = {
  cash: 'Cash',
  bkash: 'bKash',
  nagad: 'Nagad',
  rocket: 'Rocket',
  bank_transfer: 'Bank Transfer',
  card: 'Card',
  other: 'Other',
}

function ReceiptRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-5 border-b border-slate-100 py-3 text-sm">
      <span className="text-slate-500">
        {label}
      </span>
      <span className="max-w-[65%] break-words text-right font-medium text-slate-800">
        {value ?? '—'}
      </span>
    </div>
  )
}

export default function PaymentReceipt({
  paymentId,
  onClose,
}) {
  const [receipt, setReceipt] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function loadReceipt() {
      try {
        const result = await getPaymentReceipt(
          paymentId,
          controller.signal
        )

        if (!result?.payment_number) {
          throw new Error('Invalid receipt response')
        }

        if (active) {
          setReceipt(result)
        }
      } catch (err) {
        if (!active || controller.signal.aborted) return

        setError(
          err.response?.data?.message ||
          'Unable to retrieve payment receipt.'
        )
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadReceipt()

    return () => {
      active = false
      controller.abort()
    }
  }, [paymentId])

  return createPortal(
    <div
      id="netops-receipt-root"
      role="dialog"
      aria-modal="true"
      aria-label="Payment receipt"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-100 p-4 md:p-8"
    >
      <style>{`
        @media print {
          @page {
            size: A4;
            margin: 15mm;
          }

          html,
          body {
            background: white !important;
            overflow: visible !important;
          }

          body > *:not(#netops-receipt-root) {
            display: none !important;
          }

          #netops-receipt-root {
            position: static !important;
            overflow: visible !important;
            background: white !important;
            padding: 0 !important;
          }

          #payment-receipt-paper {
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
          }

          .receipt-no-print {
            display: none !important;
          }

          * {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
        }
      `}</style>

      <div className="mx-auto max-w-3xl space-y-5">
        <div className="receipt-no-print flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700"
          >
            <ArrowLeft size={18} />
            Back to Payments
          </button>

          {receipt && !loading && !error && (
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-3 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Printer size={18} />
              Print / Save as PDF
            </button>
          )}
        </div>

        {loading && (
          <div className="flex items-center justify-center gap-3 rounded-xl bg-white py-20 text-slate-500">
            <LoaderCircle
              size={26}
              className="animate-spin text-blue-600"
            />
            Loading payment receipt...
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-red-700"
          >
            <AlertCircle size={22} />
            {error}
          </div>
        )}

        {!loading && !error && receipt && (
          <article
            id="payment-receipt-paper"
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:p-10"
          >
            <header className="flex items-center gap-4 border-b border-slate-200 pb-6">
              <div className="rounded-xl bg-blue-600 p-3 text-white">
                <Network size={30} />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  NetOps ERP
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  ISP Management &amp; Billing
                </p>
              </div>
            </header>

            <div className="py-7 text-center">
              <h2 className="text-2xl font-bold tracking-wide text-slate-900">
                PAYMENT RECEIPT
              </h2>
              <p className="mt-2 break-all text-sm text-slate-500">
                {receipt.payment_number}
              </p>
            </div>

            <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-7 text-center">
              <CheckCircle
                size={44}
                className="mx-auto text-emerald-600"
              />
              <p className="mt-4 text-sm text-slate-500">
                Amount Received
              </p>
              <p className="mt-2 text-4xl font-bold text-emerald-700">
                {formatMoney(
                  receipt.amount,
                  receipt.currency
                )}
              </p>
              <p className="mt-3 text-sm font-medium text-emerald-700">
                Payment Completed
              </p>
            </section>

            <section className="mt-8">
              <h3 className="text-xs font-bold uppercase tracking-wider text-blue-600">
                Customer Information
              </h3>
              <ReceiptRow
                label="Customer Name"
                value={receipt.customer?.name}
              />
              <ReceiptRow
                label="Customer Code"
                value={receipt.customer?.customer_code}
              />
              <ReceiptRow
                label="Subscription"
                value={receipt.subscription?.subscription_code}
              />
              <ReceiptRow
                label="Internet Plan"
                value={receipt.subscription?.internet_plan}
              />
            </section>

            <section className="mt-7">
              <h3 className="text-xs font-bold uppercase tracking-wider text-blue-600">
                Transaction Information
              </h3>
              <ReceiptRow
                label="Invoice Number"
                value={receipt.invoice?.invoice_number}
              />
              <ReceiptRow
                label="Invoice Total"
                value={formatMoney(
                  receipt.invoice?.total_amount,
                  receipt.invoice?.currency
                )}
              />
              <ReceiptRow
                label="Payment Method"
                value={
                  methodLabels[receipt.payment_method] ??
                  receipt.payment_method
                }
              />
              <ReceiptRow
                label="Transaction Reference"
                value={receipt.transaction_reference}
              />
              <ReceiptRow
                label="Payment Date"
                value={formatDate(receipt.paid_at)}
              />
              <ReceiptRow
                label="Received By"
                value={receipt.received_by}
              />
              <ReceiptRow
                label="Payment Status"
                value="Completed"
              />
              <ReceiptRow
                label="Currency"
                value={receipt.currency}
              />
            </section>

            {receipt.notes && (
              <section className="mt-6 rounded-lg bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Notes
                </p>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-700">
                  {receipt.notes}
                </p>
              </section>
            )}

            <footer className="mt-10 border-t border-slate-200 pt-6 text-center">
              <p className="font-medium text-slate-700">
                Thank you for your payment.
              </p>
              <p className="mt-2 text-xs text-slate-400">
                This receipt confirms the recorded payment only.
                It does not necessarily indicate full settlement
                of the associated invoice.
              </p>
              <p className="mt-3 text-xs text-slate-400">
                Generated by NetOps ERP
              </p>
            </footer>
          </article>
        )}
      </div>
    </div>,
    document.body
  )
}
