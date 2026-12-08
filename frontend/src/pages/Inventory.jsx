import { useEffect, useState } from 'react'

import {
  Package,
  Plus,
  Search,
  RefreshCw,
  X,
} from 'lucide-react'

import {
  getInventory,
  getInventoryAsset,
  getInventoryCustomers,
  createInventoryAsset,
  transitionInventoryAsset,
} from '../services/inventory'

const categories = [
  'router',
  'onu',
  'olt',
  'switch',
  'cable',
  'accessory',
  'other',
]

const statuses = [
  'available',
  'assigned',
  'damaged',
  'retired',
]

const initialForm = {
  name: '',
  category: 'onu',
  brand: '',
  model: '',
  serial_number: '',
  purchase_price: '',
  purchase_date: '',
  notes: '',
}

const operations = {
  available: [
    ['issue', 'Issue to customer'],
    ['damage', 'Mark damaged'],
    ['retire', 'Retire equipment'],
  ],

  assigned: [
    ['return', 'Return equipment'],
  ],

  damaged: [
    ['repair', 'Mark repaired'],
    ['retire', 'Retire equipment'],
  ],

  retired: [],
}

const input =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500'

const primary =
  'rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50'

const secondary =
  'rounded-lg border border-slate-300 px-4 py-2.5 text-sm hover:bg-slate-50 disabled:opacity-50'

const statusColors = {
  available: 'bg-green-50 text-green-700',
  assigned: 'bg-blue-50 text-blue-700',
  damaged: 'bg-amber-50 text-amber-700',
  retired: 'bg-slate-100 text-slate-600',
}

function money(value) {
  if (value === null || value === undefined) {
    return 'Not recorded'
  }

  return Number(value).toLocaleString('en-BD', {
    style: 'currency',
    currency: 'BDT',
  })
}

function errorMessage(error) {
  return Object.values(
    error.response?.data?.errors ?? {}
  ).flat().join(' ')
    || error.response?.data?.message
    || 'Unable to complete the operation.'
}

function StatusBadge({ status }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
        statusColors[status] ?? 'bg-slate-100'
      }`}
    >
      {status}
    </span>
  )
}

export default function Inventory() {
  const [records, setRecords] = useState([])
  const [summary, setSummary] = useState({})
  const [valuation, setValuation] = useState({})
  const [canManage, setCanManage] = useState(false)

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')

  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [revision, setRevision] = useState(0)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState(initialForm)

  const [selected, setSelected] = useState(null)
  const [action, setAction] = useState('')
  const [reason, setReason] = useState('')

  const [condition, setCondition] =
    useState('available')

  const [customers, setCustomers] = useState([])
  const [customerSearch, setCustomerSearch] =
    useState('')

  const [customerId, setCustomerId] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function load() {
      try {
        const result = await getInventory({
          search: search || undefined,
          category: category || undefined,
          status: status || undefined,
          page,
        }, controller.signal)

        if (!active) return

        setRecords(result.data ?? [])
        setSummary(result.summary ?? {})
        setValuation(result.valuation ?? {})
        setCanManage(result.can_manage === true)
        setLastPage(result.last_page ?? 1)
      } catch (err) {
        if (active && !controller.signal.aborted) {
          setRecords([])
          setSummary({})
          setValuation({})
          setCanManage(false)
          setError(errorMessage(err))
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
      controller.abort()
    }
  }, [search, category, status, page, revision])

  function refresh() {
    setLoading(true)
    setRevision(value => value + 1)
  }

  function changeFilter(setter, value) {
    setPage(1)
    setLoading(true)
    setter(value)
  }

  function changeForm(field, value) {
    setForm(previous => ({
      ...previous,
      [field]: value,
    }))
  }

  function clearMessages() {
    setError('')
    setSuccess('')
  }

  async function submitAsset(event) {
    event.preventDefault()

    if (!canManage || saving) return

    clearMessages()
    setSaving(true)

    try {
      const data = Object.fromEntries(
        Object.entries(form).map(([key, value]) => [
          key,
          value === '' ? null : value,
        ])
      )

      const result = await createInventoryAsset(data)

      setSuccess(result.message)
      setForm(initialForm)
      setShowCreate(false)
      setPage(1)
      refresh()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function openAsset(id) {
    if (saving) return

    clearMessages()
    setSaving(true)

    try {
      const asset = await getInventoryAsset(id)

      setSelected(asset)
      setShowCreate(false)
      setAction('')
      setReason('')
      setCustomerId('')
      setCustomerSearch('')
      setCondition('available')

      if (canManage) {
        const data = await getInventoryCustomers()
        setCustomers(data)
      }
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function findCustomers() {
    setSaving(true)
    setError('')

    try {
      const result = await getInventoryCustomers(
        customerSearch
      )

      setCustomers(result)
      setCustomerId('')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function submitMovement(event) {
    event.preventDefault()

    if (
      !selected ||
      !canManage ||
      saving ||
      !action ||
      !reason.trim()
    ) return

    if (
      action === 'retire' &&
      !window.confirm(
        'Permanently retire this equipment?'
      )
    ) return

    clearMessages()
    setSaving(true)

    try {
      const data = {
        action,
        reason: reason.trim(),
      }

      if (action === 'issue') {
        data.customer_id = Number(customerId)
      }

      if (action === 'return') {
        data.condition = condition
      }

      const result = await transitionInventoryAsset(
        selected.id,
        data
      )

      setSuccess(result.message)

      const updated = await getInventoryAsset(selected.id)

      setSelected(updated)
      setAction('')
      setReason('')
      setCustomerId('')
      setCondition('available')

      refresh()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">

      <header className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Operations Management
          </p>

          <h1 className="mt-1 text-3xl font-bold text-slate-900">
            Inventory Management
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Track network equipment and customer assets.
          </p>
        </div>

        {canManage && (
          <button
            className={primary}
            disabled={saving}
            onClick={() => {
              clearMessages()
              setSelected(null)
              setForm(initialForm)
              setShowCreate(true)
            }}
          >
            <span className="flex items-center gap-2">
              <Plus size={18} />
              Add Equipment
            </span>
          </button>
        )}

      </header>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700"
        >
          {success}
        </div>
      )}

      {/* Inventory statistics */}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">

        {[
          'total',
          ...statuses,
        ].map(item => (
          <div
            key={item}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >

            <div className="flex justify-between">
              <p className="text-sm capitalize text-slate-500">
                {item === 'total'
                  ? 'Total Equipment'
                  : item}
              </p>

              <Package
                size={18}
                className="text-slate-400"
              />
            </div>

            <p className="mt-3 text-3xl font-bold text-slate-900">
              {summary[item] ?? 0}
            </p>

            {item !== 'total' && (
              <p className="mt-2 text-xs text-slate-500">
                Recorded cost: {money(valuation[item] ?? 0)}
              </p>
            )}

          </div>
        ))}

      </div>

      {/* Equipment registration */}

      {showCreate && canManage && (
        <section className="rounded-xl border bg-white p-6">

          <div className="mb-5 flex items-center justify-between">

            <h2 className="text-lg font-semibold">
              Register Equipment
            </h2>

            <button
              disabled={saving}
              aria-label="Close equipment form"
              onClick={() => setShowCreate(false)}
            >
              <X size={20} />
            </button>

          </div>

          <form
            className="space-y-4"
            onSubmit={submitAsset}
          >

            <div className="grid gap-4 md:grid-cols-2">

              {[
                ['name', 'Equipment Name', true, 200],
                ['brand', 'Brand', false, 100],
                ['model', 'Model', false, 100],
                ['serial_number', 'Serial Number', false, 150],
              ].map(([field, label, required, max]) => (
                <label
                  key={field}
                  className="block text-sm font-medium"
                >
                  {label}

                  <input
                    className={`${input} mt-1`}
                    value={form[field]}
                    required={required}
                    maxLength={max}
                    onChange={event =>
                      changeForm(field, event.target.value)
                    }
                  />
                </label>
              ))}

              <label className="block text-sm font-medium">
                Category

                <select
                  className={`${input} mt-1 capitalize`}
                  value={form.category}
                  onChange={event =>
                    changeForm('category', event.target.value)
                  }
                >
                  {categories.map(item => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-medium">
                Purchase Price (BDT)

                <input
                  className={`${input} mt-1`}
                  type="number"
                  min="0"
                  max="9999999999.99"
                  step="0.01"
                  value={form.purchase_price}
                  onChange={event =>
                    changeForm(
                      'purchase_price',
                      event.target.value
                    )
                  }
                />
              </label>

              <label className="block text-sm font-medium">
                Purchase Date

                <input
                  className={`${input} mt-1`}
                  type="date"
                  value={form.purchase_date}
                  onChange={event =>
                    changeForm(
                      'purchase_date',
                      event.target.value
                    )
                  }
                />
              </label>

            </div>

            <label className="block text-sm font-medium">
              Notes

              <textarea
                className={`${input} mt-1`}
                rows={3}
                maxLength={5000}
                value={form.notes}
                onChange={event =>
                  changeForm('notes', event.target.value)
                }
              />
            </label>

            <button
              type="submit"
              className={primary}
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Register Equipment'}
            </button>

          </form>

        </section>
      )}

      {/* Inventory directory */}

      <section className="overflow-hidden rounded-xl border bg-white">

        <div className="flex flex-wrap gap-3 border-b p-4">

          <div className="flex min-w-52 flex-1 items-center gap-2 rounded-lg border px-3">
            <Search size={18} className="text-slate-400" />

            <input
              className="w-full py-2.5 text-sm outline-none"
              placeholder="Search equipment or serial number..."
              value={search}
              onChange={event =>
                changeFilter(setSearch, event.target.value)
              }
            />
          </div>

          <select
            className="rounded-lg border px-3 text-sm capitalize"
            aria-label="Filter category"
            value={category}
            onChange={event =>
              changeFilter(setCategory, event.target.value)
            }
          >
            <option value="">All Categories</option>

            {categories.map(item => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            className="rounded-lg border px-3 text-sm capitalize"
            aria-label="Filter status"
            value={status}
            onChange={event =>
              changeFilter(setStatus, event.target.value)
            }
          >
            <option value="">All Statuses</option>

            {statuses.map(item => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <button
            className={secondary}
            onClick={refresh}
            aria-label="Refresh inventory"
          >
            <RefreshCw size={18} />
          </button>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full text-left text-sm">

            <thead className="bg-slate-50 text-xs uppercase text-slate-500">

              <tr>
                <th className="p-4">Equipment</th>
                <th className="p-4">Serial Number</th>
                <th className="p-4">Purchase Cost</th>
                <th className="p-4">Status</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Action</th>
              </tr>

            </thead>

            <tbody className="divide-y">

              {loading ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center">
                    Loading inventory...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="p-10 text-center text-slate-500"
                  >
                    No equipment found.
                  </td>
                </tr>
              ) : records.map(asset => (
                <tr
                  key={asset.id}
                  className="hover:bg-slate-50"
                >

                  <td className="p-4">
                    <p className="font-semibold">
                      {asset.name}
                    </p>

                    <p className="text-xs text-slate-500">
                      {asset.asset_code}
                      {' · '}
                      {asset.category.toUpperCase()}
                    </p>
                  </td>

                  <td className="p-4">
                    {asset.serial_number ?? '—'}
                  </td>

                  <td className="p-4">
                    {money(asset.purchase_price)}
                  </td>

                  <td className="p-4">
                    <StatusBadge status={asset.status} />
                  </td>

                  <td className="p-4">
                    {asset.customer?.full_name ?? '—'}
                  </td>

                  <td className="p-4">

                    <button
                      className="font-medium text-blue-600"
                      disabled={saving}
                      onClick={() => openAsset(asset.id)}
                    >
                      View
                    </button>

                  </td>

                </tr>
              ))}

            </tbody>

          </table>

        </div>

        <div className="flex items-center justify-end gap-3 border-t p-4 text-sm">

          <button
            className={secondary}
            disabled={page <= 1 || loading}
            onClick={() => {
              setLoading(true)
              setPage(value => value - 1)
            }}
          >
            Previous
          </button>

          <span>
            Page {page} of {lastPage}
          </span>

          <button
            className={secondary}
            disabled={page >= lastPage || loading}
            onClick={() => {
              setLoading(true)
              setPage(value => value + 1)
            }}
          >
            Next
          </button>

        </div>

      </section>

      {/* Equipment details */}

      {selected && (
        <section className="space-y-5 rounded-xl border bg-white p-6">

          <div className="flex items-start justify-between">

            <div>
              <p className="text-xs text-slate-500">
                {selected.asset_code}
              </p>

              <h2 className="mt-1 text-xl font-bold">
                {selected.name}
              </h2>
            </div>

            <button
              disabled={saving}
              aria-label="Close equipment details"
              onClick={() => setSelected(null)}
            >
              <X size={20} />
            </button>

          </div>

          <div>
            <StatusBadge status={selected.status} />
          </div>

          <div className="grid gap-4 rounded-lg bg-slate-50 p-4 text-sm md:grid-cols-3">

            {[
              ['Brand', selected.brand],
              ['Model', selected.model],
              ['Serial Number', selected.serial_number],
              ['Customer', selected.customer?.full_name],
              ['Purchase Cost', money(selected.purchase_price)],
              [
                'Purchase Date',
                selected.purchase_date?.slice(0, 10),
              ],
            ].map(([label, value]) => (
              <div key={label}>
                <p className="text-xs text-slate-500">
                  {label}
                </p>

                <p className="mt-1 font-medium">
                  {value ?? '—'}
                </p>
              </div>
            ))}

          </div>

          {selected.notes && (
            <p className="whitespace-pre-wrap text-sm">
              {selected.notes}
            </p>
          )}

          {/* Equipment operations */}

          {canManage &&
            operations[selected.status]?.length > 0 && (

            <form
              className="space-y-4 border-t pt-5"
              onSubmit={submitMovement}
            >

              <h3 className="font-semibold">
                Equipment Operations
              </h3>

              <label className="block text-sm font-medium">
                Operation

                <select
                  className={`${input} mt-1`}
                  required
                  value={action}
                  onChange={event => {
                    setAction(event.target.value)
                    setReason('')
                    setCustomerId('')
                  }}
                >
                  <option value="">
                    Select operation
                  </option>

                  {operations[selected.status].map(
                    ([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    )
                  )}
                </select>
              </label>

              {action === 'issue' && (
                <div className="space-y-3">

                  <div className="flex gap-2">

                    <input
                      className={input}
                      placeholder="Find active customer..."
                      value={customerSearch}
                      onChange={event =>
                        setCustomerSearch(event.target.value)
                      }
                    />

                    <button
                      type="button"
                      className={secondary}
                      disabled={saving}
                      onClick={findCustomers}
                    >
                      Search
                    </button>

                  </div>

                  <label className="block text-sm font-medium">
                    Assign Customer

                    <select
                      className={`${input} mt-1`}
                      required
                      value={customerId}
                      onChange={event =>
                        setCustomerId(event.target.value)
                      }
                    >
                      <option value="">
                        Select customer
                      </option>

                      {customers.map(customer => (
                        <option
                          key={customer.id}
                          value={customer.id}
                        >
                          {customer.full_name}
                          {' — '}
                          {customer.customer_code}
                        </option>
                      ))}
                    </select>
                  </label>

                </div>
              )}

              {action === 'return' && (
                <label className="block text-sm font-medium">
                  Returned Equipment Condition

                  <select
                    className={`${input} mt-1`}
                    value={condition}
                    onChange={event =>
                      setCondition(event.target.value)
                    }
                  >
                    <option value="available">
                      Good condition
                    </option>

                    <option value="damaged">
                      Damaged
                    </option>
                  </select>
                </label>
              )}

              <label className="block text-sm font-medium">
                Reason

                <textarea
                  className={`${input} mt-1`}
                  required
                  rows={3}
                  maxLength={2000}
                  value={reason}
                  onChange={event =>
                    setReason(event.target.value)
                  }
                />
              </label>

              <button
                type="submit"
                className={primary}
                disabled={
                  saving ||
                  !action ||
                  !reason.trim() ||
                  (action === 'issue' && !customerId)
                }
              >
                {saving ? 'Processing...' : 'Confirm Operation'}
              </button>

            </form>
          )}

          {/* Movement history */}

          <div className="space-y-3 border-t pt-5">

            <h3 className="font-semibold">
              Equipment Movement History
            </h3>

            {selected.movements?.length ? (
              selected.movements.map(item => (
                <div
                  key={item.id}
                  className="space-y-2 rounded-lg border p-4"
                >

                  <div className="flex justify-between gap-3">

                    <p className="font-semibold capitalize">
                      {item.action}
                    </p>

                    <p className="text-xs text-slate-500">
                      {new Date(item.created_at)
                        .toLocaleString('en-BD')}
                    </p>

                  </div>

                  <p className="text-sm text-slate-600">
                    {item.previous_status ?? 'New'}
                    {' → '}
                    {item.new_status}
                  </p>

                  <p className="text-sm text-slate-600">
                    Previous customer:
                    {' '}
                    {item.previous_customer?.full_name ?? '—'}
                  </p>

                  <p className="text-sm text-slate-600">
                    New customer:
                    {' '}
                    {item.new_customer?.full_name ?? '—'}
                  </p>

                  <p className="whitespace-pre-wrap text-sm">
                    {item.reason}
                  </p>

                  <p className="text-xs text-slate-500">
                    Recorded by:
                    {' '}
                    {item.user?.name ?? 'Former staff member'}
                  </p>

                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">
                No movement history.
              </p>
            )}

          </div>

        </section>
      )}

    </div>
  )
}