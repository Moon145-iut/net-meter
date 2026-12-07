import { useEffect, useState } from 'react'

import {
  Receipt,
  FileText,
  CheckCircle,
  XCircle,
  RefreshCw,
  Search,
  Eye,
  Printer,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
} from 'lucide-react'

import {
  getInvoices,
  getInvoice,
} from '../services/invoices'

import { useAuth } from '../context/AuthContext'
import InvoiceForm from '../components/InvoiceForm'
import BillingOverview from '../components/BillingOverview'


const statusStyles = {
  draft: 'bg-amber-50 text-amber-700',
  issued: 'bg-emerald-50 text-emerald-700',
  void: 'bg-red-50 text-red-700',
}


const statCards = [
  {
    key: 'total',
    label: 'Total Invoices',
    icon: Receipt,
    color: 'text-blue-600',
  },
  {
    key: 'issued',
    label: 'Issued Invoices',
    icon: CheckCircle,
    color: 'text-emerald-600',
  },
  {
    key: 'draft',
    label: 'Draft Invoices',
    icon: FileText,
    color: 'text-amber-600',
  },
  {
    key: 'void',
    label: 'Void Invoices',
    icon: XCircle,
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


function formatDate(value) {
  return value ? String(value).slice(0, 10) : '—'
}


function StatusBadge({ status }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
        statusStyles[status] ??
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


// Complete invoice details and print layout.

function InvoiceDetails({ invoice, onClose }) {

  const customer = invoice.subscription?.customer

  const plan = invoice.subscription?.internet_plan

  const currency = invoice.currency ?? 'BDT'

  return (

    <div className="space-y-5">

      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }

          #invoice-print,
          #invoice-print * {
            visibility: visible;
          }

          #invoice-print {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 20px;
            border: none;
            box-shadow: none;
          }

          .no-print {
            display: none !important;
          }
        }
      `}</style>


      <div className="no-print flex flex-wrap items-center justify-between gap-3">

        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700"
        >

          <ArrowLeft size={17} />

          Back to Invoices

        </button>


        <button
          type="button"
          onClick={() => window.print()}
          className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
        >

          <Printer size={17} />

          Print Invoice

        </button>

      </div>


      <section
        id="invoice-print"
        className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm"
      >

        {/* Invoice header */}

        <div className="flex flex-wrap items-start justify-between gap-5 border-b border-slate-200 pb-6">

          <div>

            <h1 className="text-2xl font-bold text-blue-600">
              NetOps ERP
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              ISP Billing Services
            </p>

          </div>


          <div className="text-right">

            <h2 className="text-3xl font-bold text-slate-900">
              INVOICE
            </h2>

            <p className="mt-2 break-all text-sm text-slate-600">
              {invoice.invoice_number}
            </p>

            <div className="mt-3">

              <StatusBadge status={invoice.status} />

            </div>

          </div>

        </div>


        {/* Customer and invoice information */}

        <div className="grid gap-6 py-6 md:grid-cols-2">

          <div className="space-y-2">

            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Bill To
            </p>

            <p className="text-lg font-semibold text-slate-900">
              {customer?.full_name ?? 'Unknown Customer'}
            </p>

            <p className="text-sm text-slate-600">
              {customer?.customer_code ?? '—'}
            </p>

            <p className="text-sm text-slate-600">
              {customer?.phone ?? '—'}
            </p>

            <p className="text-sm text-slate-600">

              Subscription: {' '}

              {invoice.subscription?.subscription_code ?? '—'}

            </p>

            <p className="text-sm text-slate-600">

              Plan: {plan?.name ?? '—'}

            </p>

          </div>


          <div className="space-y-3">

            {[
              ['Issue Date', formatDate(invoice.issue_date)],
              ['Due Date', formatDate(invoice.due_date)],
              [
                'Billing Period Start',
                formatDate(invoice.billing_period_start),
              ],
              [
                'Billing Period End',
                formatDate(invoice.billing_period_end),
              ],
              ['Currency', currency],
            ].map(([label, value]) => (

              <div
                key={label}
                className="flex justify-between gap-3 text-sm"
              >

                <span className="text-slate-500">
                  {label}
                </span>

                <span className="font-medium text-slate-800">
                  {value}
                </span>

              </div>

            ))}

          </div>

        </div>


        {/* Invoice line items */}

        <div className="overflow-x-auto">

          <table className="w-full text-left text-sm">

            <thead className="bg-slate-100 text-xs uppercase text-slate-600">

              <tr>

                <th className="px-4 py-4">
                  Description
                </th>

                <th className="px-4 py-4 text-right">
                  Quantity
                </th>

                <th className="px-4 py-4 text-right">
                  Unit Price
                </th>

                <th className="px-4 py-4 text-right">
                  Amount
                </th>

              </tr>

            </thead>


            <tbody className="divide-y divide-slate-200">

              {(invoice.items ?? []).map(item => (

                <tr key={item.id}>

                  <td className="px-4 py-4">

                    <p className="font-medium text-slate-900">
                      {item.description}
                    </p>

                    <p className="mt-1 text-xs capitalize text-slate-500">
                      {item.item_type}
                    </p>

                  </td>

                  <td className="px-4 py-4 text-right">
                    {item.quantity}
                  </td>

                  <td className="px-4 py-4 text-right">

                    {formatMoney(
                      item.unit_price,
                      currency
                    )}

                  </td>

                  <td className="px-4 py-4 text-right font-medium">

                    {formatMoney(
                      item.amount,
                      currency
                    )}

                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>


        {/* Invoice financial summary */}

        <div className="mt-6 flex justify-end">

          <div className="w-full max-w-sm space-y-4 rounded-xl bg-slate-50 p-5">

            <div className="flex justify-between text-sm">

              <span className="text-slate-500">
                Subtotal
              </span>

              <strong>

                {formatMoney(
                  invoice.subtotal,
                  currency
                )}

              </strong>

            </div>


            <div className="flex justify-between text-sm">

              <span className="text-slate-500">
                Discount
              </span>

              <strong>

                {formatMoney(
                  invoice.discount_amount,
                  currency
                )}

              </strong>

            </div>


            <div className="flex justify-between border-t border-slate-200 pt-4">

              <span className="font-semibold text-slate-700">
                Invoice Total
              </span>

              <strong className="text-2xl text-blue-600">

                {formatMoney(
                  invoice.total_amount,
                  currency
                )}

              </strong>

            </div>

          </div>

        </div>


        {invoice.notes && (

          <div className="mt-8 rounded-lg bg-slate-50 p-4">

            <p className="text-xs font-semibold uppercase text-slate-500">
              Notes
            </p>

            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
              {invoice.notes}
            </p>

          </div>

        )}


        <footer className="mt-8 border-t border-slate-200 pt-5 text-center text-xs text-slate-400">

          Generated by NetOps ERP.

          Invoice status does not indicate payment completion.

        </footer>

      </section>

    </div>
  )
}


// Main invoice directory.

export default function Invoices() {

  const { hasPermission } = useAuth()

  const canManage = hasPermission('invoices.manage')

  const [showInvoiceForm, setShowInvoiceForm] =
    useState(false)

  const [success, setSuccess] = useState('')

  const [invoices, setInvoices] = useState([])

  const [summary, setSummary] = useState({})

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

  const [selectedId, setSelectedId] = useState(null)

  const [selectedInvoice, setSelectedInvoice] = useState(null)

  const [detailLoading, setDetailLoading] = useState(false)

  const [detailError, setDetailError] = useState('')


  // Retrieve invoice directory.

  useEffect(() => {

    const controller = new AbortController()

    let active = true

    async function loadInvoices() {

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

        const result = await getInvoices(
          params,
          controller.signal
        )

        if (!Array.isArray(result?.data)) {
          throw new Error('Invalid invoice API response')
        }

        if (!active) return

        if (page > result.last_page) {
          active = false
          setPage(result.last_page)
          return
        }

        setInvoices(result.data)

        setSummary(result.summary ?? {})

        setPagination({
          total: result.total,
          last_page: result.last_page,
          from: result.from,
          to: result.to,
        })

        setError('')

      } catch (err) {

        if (!active || controller.signal.aborted) return

        setInvoices([])
        setSummary({})

        setError(
          err.response?.status === 403
            ? 'You do not have permission to view invoices.'
            : 'Unable to retrieve invoices.'
        )

      } finally {

        if (active) {
          setLoading(false)
        }

      }
    }

    loadInvoices()

    return () => {

      active = false

      controller.abort()
    }

  }, [
    page,
    search,
    status,
    refreshCount,
  ])


  // Retrieve selected invoice and line items.

  useEffect(() => {

    if (selectedId === null) return

    const controller = new AbortController()

    let active = true

    async function loadDetails() {

      try {

        const invoice = await getInvoice(
          selectedId,
          controller.signal
        )

        if (active) {

          setSelectedInvoice(invoice)

          setDetailError('')
        }

      } catch (err) {

        if (!active || controller.signal.aborted) return

        setDetailError(
          err.response?.status === 403
            ? 'You do not have permission to view this invoice.'
            : 'Unable to retrieve invoice details.'
        )

      } finally {

        if (active) {
          setDetailLoading(false)
        }

      }

    }

    loadDetails()

    return () => {

      active = false

      controller.abort()
    }

  }, [selectedId])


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


  function openInvoice(id) {

    setSelectedInvoice(null)

    setDetailError('')

    setDetailLoading(true)

    setSelectedId(id)
  }


  function closeInvoice() {

    setSelectedId(null)

    setSelectedInvoice(null)

    setDetailError('')

    setDetailLoading(false)
  }

  function handleInvoiceGenerated(response) {
    setShowInvoiceForm(false)

    setSuccess(
      response.message || 'Invoice generated successfully.'
    )

    setSearchInput('')
    setSearch('')
    setStatus('')
    setPage(1)

    refresh()

    if (response.data?.id) {
      openInvoice(response.data.id)
    }
  }

  if (showInvoiceForm && canManage) {
    return (
      <InvoiceForm
        onClose={() => setShowInvoiceForm(false)}
        onSuccess={handleInvoiceGenerated}
      />
    )
  }

  // Invoice details view.

  if (selectedId !== null) {

    if (detailLoading) {

      return (

        <div className="flex items-center justify-center gap-3 py-20 text-slate-500">

          <LoaderCircle
            size={28}
            className="animate-spin text-blue-600"
          />

          Loading invoice details...

        </div>

      )
    }


    if (detailError || !selectedInvoice) {

      return (

        <div className="space-y-4">

          <button
            type="button"
            onClick={closeInvoice}
            className="flex items-center gap-2 text-sm text-slate-600"
          >

            <ArrowLeft size={17} />

            Back to Invoices

          </button>

          <div
            role="alert"
            className="rounded-lg bg-red-50 p-4 text-sm text-red-700"
          >

            {detailError || 'Invoice unavailable.'}

          </div>

        </div>

      )
    }


    return (

      <InvoiceDetails
        invoice={selectedInvoice}
        onClose={closeInvoice}
      />

    )
  }


  // Invoice directory view.

  return (

    <div className="space-y-6">

      {/* Page header */}

      <section className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Financial Management
          </p>

          <h1 className="mt-2 text-3xl font-bold text-slate-900">
            Invoices &amp; Billing
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage customer invoices and billing records.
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
              size={16}
              className={loading ? 'animate-spin' : ''}
            />

            Refresh

          </button>

          {canManage && (
            <button
              type="button"
              onClick={() => {
                setSuccess('')
                setShowInvoiceForm(true)
              }}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Receipt size={18} />
              Generate Invoice
            </button>
          )}

        </div>

      </section>


      {/* Recurring Billing Overview */}

      {canManage && <BillingOverview />}


      {/* Invoice statistics */}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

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


      {/* Financial summary */}

      {!loading && !error && (

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

          <p className="text-sm font-medium text-slate-500">
            Total Issued Invoice Value
          </p>

          <div className="mt-3 flex flex-wrap gap-6">

            {(summary.issued_amounts ?? []).length > 0 ? (

              summary.issued_amounts.map(record => (

                <div key={record.currency}>

                  <p className="text-3xl font-bold text-slate-900">

                    {formatMoney(
                      record.amount,
                      record.currency
                    )}

                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {record.currency}
                  </p>

                </div>

              ))

            ) : (

              <p className="text-3xl font-bold text-slate-900">
                {formatMoney(0)}
              </p>

            )}

          </div>

          <p className="mt-3 text-xs text-slate-400">
            Total issued invoice value, not collected revenue.
          </p>

        </section>

      )}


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


      {/* Invoice directory */}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

        <div className="border-b border-slate-200 p-5">

          <h2 className="text-lg font-semibold text-slate-900">
            Invoice Directory
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Search and view customer billing records.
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
                  aria-label="Search invoices"
                  value={searchInput}
                  maxLength={150}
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
              aria-label="Invoice status"
              value={status}
              onChange={event => {

                setStatus(event.target.value)

                setPage(1)

                refresh()
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >

              <option value="">All Statuses</option>

              <option value="draft">Draft</option>

              <option value="issued">Issued</option>

              <option value="void">Void</option>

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


        {/* Loading and empty states */}

        {loading ? (

          <div className="flex flex-col items-center gap-3 py-20">

            <LoaderCircle
              size={32}
              className="animate-spin text-blue-600"
            />

            <p className="text-sm text-slate-500">
              Loading invoices...
            </p>

          </div>

        ) : invoices.length === 0 ? (

          <div className="flex flex-col items-center gap-3 py-16">

            <Receipt
              size={42}
              className="text-slate-300"
            />

            <p className="font-medium text-slate-700">

              {error
                ? 'Invoice records unavailable'
                : 'No invoices found'}

            </p>

          </div>

        ) : (

          <div className="overflow-x-auto">

            <table className="w-full whitespace-nowrap text-left text-sm">

              <thead className="bg-slate-50 text-xs uppercase text-slate-500">

                <tr>

                  <th className="px-5 py-4">
                    Invoice
                  </th>

                  <th className="px-5 py-4">
                    Customer
                  </th>

                  <th className="px-5 py-4">
                    Billing Period
                  </th>

                  <th className="px-5 py-4">
                    Due Date
                  </th>

                  <th className="px-5 py-4">
                    Total Amount
                  </th>

                  <th className="px-5 py-4">
                    Status
                  </th>

                  <th className="px-5 py-4">
                    Actions
                  </th>

                </tr>

              </thead>


              <tbody className="divide-y divide-slate-100">

                {invoices.map(invoice => (

                  <tr
                    key={invoice.id}
                    className="hover:bg-slate-50"
                  >

                    <td className="px-5 py-4">

                      <p className="font-medium text-slate-900">
                        {invoice.invoice_number}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {invoice.subscription?.subscription_code ?? '—'}
                      </p>

                    </td>


                    <td className="px-5 py-4">

                      <p className="font-medium text-slate-800">
                        {invoice.subscription?.customer?.full_name ?? '—'}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {invoice.subscription?.internet_plan?.name ?? '—'}
                      </p>

                    </td>


                    <td className="px-5 py-4 text-xs text-slate-600">

                      <p>
                        {formatDate(invoice.billing_period_start)}
                      </p>

                      <p className="mt-1 text-slate-400">

                        to {formatDate(invoice.billing_period_end)}

                      </p>

                    </td>


                    <td className="px-5 py-4 text-slate-600">

                      {formatDate(invoice.due_date)}

                    </td>


                    <td className="px-5 py-4 font-semibold text-slate-900">

                      {formatMoney(
                        invoice.total_amount,
                        invoice.currency
                      )}

                    </td>


                    <td className="px-5 py-4">

                      <StatusBadge status={invoice.status} />

                    </td>


                    <td className="px-5 py-4">

                      <button
                        type="button"
                        title="View invoice"
                        aria-label={`View ${invoice.invoice_number}`}
                        onClick={() => openInvoice(invoice.id)}
                        className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                      >

                        <Eye size={18} />

                      </button>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}


        {/* Pagination */}

        {!loading && invoices.length > 0 && (

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-5">

            <p className="text-xs text-slate-500">

              Showing {pagination.from ?? 0}
              {'–'}
              {pagination.to ?? 0}
              {' of '}
              {pagination.total} invoices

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

        Invoice records are retained for financial and audit history.

        Payment collection will be managed separately.

      </p>

    </div>
  )
}