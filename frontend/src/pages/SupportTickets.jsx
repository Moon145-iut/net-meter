import { useEffect, useState } from 'react'

import {
  Archive,
  CheckCircle,
  Clock,
  Plus,
  RefreshCw,
  Search,
  Ticket,
  X,
} from 'lucide-react'

import {
  addTicketNote,
  createTicket,
  getTicket,
  getTicketOptions,
  getTickets,
  transitionTicket,
  updateTicket,
} from '../services/tickets'

const input =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500'

const button =
  'rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50'

const secondary =
  'rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50 disabled:opacity-50'

const initialForm = {
  customer_id: '',
  subject: '',
  description: '',
  category: 'connectivity',
  priority: 'medium',
  assigned_to: '',
}

const priorities = ['low', 'medium', 'high', 'urgent']
const categories = [
  'connectivity',
  'speed',
  'billing',
  'installation',
  'equipment',
  'other',
]
const statuses = ['open', 'in_progress', 'resolved', 'closed']

const statusStyles = {
  open: 'bg-blue-50 text-blue-700',
  in_progress: 'bg-amber-50 text-amber-700',
  resolved: 'bg-emerald-50 text-emerald-700',
  closed: 'bg-slate-100 text-slate-600',
}

const priorityStyles = {
  low: 'bg-slate-100 text-slate-600',
  medium: 'bg-blue-50 text-blue-700',
  high: 'bg-orange-50 text-orange-700',
  urgent: 'bg-red-50 text-red-700',
}

function readable(value) {
  return String(value ?? '').replaceAll('_', ' ')
}

function formatDate(value) {
  return value
    ? new Date(value).toLocaleString('en-BD')
    : '—'
}

function errorMessage(error) {
  return Object.values(
    error.response?.data?.errors ?? {}
  ).flat().join(' ')
    || error.response?.data?.message
    || 'Unable to complete the request.'
}

function Badge({ value, styles }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
        styles[value] ?? 'bg-slate-100 text-slate-600'
      }`}
    >
      {readable(value)}
    </span>
  )
}

function StatCard({ label, value, icon: Icon, color }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{label}</p>
        <Icon size={20} className={color} />
      </div>
      <p className="mt-3 text-3xl font-bold text-slate-900">
        {value ?? 0}
      </p>
    </div>
  )
}

export default function SupportTickets() {
  const [records, setRecords] = useState([])
  const [summary, setSummary] = useState({})
  const [canManage, setCanManage] = useState(false)

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [revision, setRevision] = useState(0)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState(initialForm)
  const [options, setOptions] = useState({
    customers: [],
    staff: [],
  })
  const [customerSearch, setCustomerSearch] = useState('')

  const [selected, setSelected] = useState(null)
  const [assignment, setAssignment] = useState('')
  const [editPriority, setEditPriority] = useState('medium')
  const [note, setNote] = useState('')
  const [resolution, setResolution] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function load() {
      try {
        const result = await getTickets({
          search: search || undefined,
          status: status || undefined,
          priority: priority || undefined,
          page,
        }, controller.signal)

        if (!active) return

        if (!Array.isArray(result?.data)) {
          throw new Error('Invalid ticket list response.')
        }

        setRecords(result.data)
        setSummary(result.summary ?? {})
        setCanManage(result.can_manage === true)
        setLastPage(result.last_page ?? 1)
        setError('')
      } catch (requestError) {
        if (active && !controller.signal.aborted) {
          setRecords([])
          setSummary({})
          setCanManage(false)
          setError(errorMessage(requestError))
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
  }, [search, status, priority, page, revision])

  function refresh() {
    setLoading(true)
    setError('')
    setRevision(value => value + 1)
  }

  function changeFilter(setter, value) {
    setPage(1)
    setLoading(true)
    setter(value)
  }

  function updateForm(field, value) {
    setForm(previous => ({
      ...previous,
      [field]: value,
    }))
  }

  async function loadOptions(query = '') {
    const result = await getTicketOptions(query)
    setOptions(result)
  }

  async function openCreate() {
    if (!canManage || saving) return

    setError('')
    setSuccess('')
    setSaving(true)

    try {
      await loadOptions()
      setForm(initialForm)
      setCustomerSearch('')
      setSelected(null)
      setShowCreate(true)
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function findCustomers() {
    if (saving) return

    setSaving(true)
    setError('')

    try {
      await loadOptions(customerSearch)
      updateForm('customer_id', '')
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function submitTicket(event) {
    event.preventDefault()
    if (saving) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const result = await createTicket({
        ...form,
        customer_id: Number(form.customer_id),
        assigned_to: form.assigned_to
          ? Number(form.assigned_to)
          : null,
      })

      setSuccess(result.message)
      setShowCreate(false)
      setForm(initialForm)
      setPage(1)
      refresh()
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function openTicket(id) {
    if (saving) return

    setSaving(true)
    setError('')

    try {
      const ticket = await getTicket(id)

      if (canManage) {
        await loadOptions()
      }

      setSelected(ticket)
      setAssignment(ticket.assigned_to ?? '')
      setEditPriority(ticket.priority)
      setNote('')
      setResolution('')
      setShowCreate(false)
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function reloadSelected() {
    if (!selected) return

    const ticket = await getTicket(selected.id)

    setSelected(ticket)
    setAssignment(ticket.assigned_to ?? '')
    setEditPriority(ticket.priority)
    refresh()
  }

  async function performOperation(operation) {
    if (saving || !selected || !canManage) return

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const result = await operation()
      setSuccess(result.message)
      setNote('')
      setResolution('')
      await reloadSelected()
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setSaving(false)
    }
  }

  function saveAssignment() {
    performOperation(() =>
      updateTicket(selected.id, {
        assigned_to: assignment ? Number(assignment) : null,
        priority: editPriority,
      })
    )
  }

  function changeStatus(nextStatus) {
    if (
      nextStatus === 'closed'
      && !window.confirm('Permanently close this ticket?')
    ) {
      return
    }

    performOperation(() =>
      transitionTicket(selected.id, {
        status: nextStatus,
        resolution: nextStatus === 'resolved'
          ? resolution
          : null,
      })
    )
  }

  function submitNote() {
    if (!note.trim()) return

    performOperation(() =>
      addTicketNote(selected.id, note.trim())
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Operations Management
          </p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">
            Support Tickets
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage customer complaints and technical support.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            className={button}
            onClick={openCreate}
            disabled={saving}
          >
            <span className="flex items-center gap-2">
              <Plus size={17} />
              New Ticket
            </span>
          </button>
        )}
      </div>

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

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Open"
          value={summary.open}
          icon={Ticket}
          color="text-blue-600"
        />
        <StatCard
          label="In Progress"
          value={summary.in_progress}
          icon={Clock}
          color="text-amber-600"
        />
        <StatCard
          label="Resolved"
          value={summary.resolved}
          icon={CheckCircle}
          color="text-green-600"
        />
        <StatCard
          label="Closed"
          value={summary.closed}
          icon={Archive}
          color="text-slate-500"
        />
      </div>

      {showCreate && canManage && (
        <section className="space-y-5 rounded-xl border bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              Create Support Ticket
            </h2>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              disabled={saving}
              aria-label="Close form"
            >
              <X size={20} />
            </button>
          </div>

          <form onSubmit={submitTicket} className="space-y-4">
            <div className="flex gap-2">
              <input
                className={input}
                placeholder="Find customer by name or code"
                aria-label="Search customers"
                value={customerSearch}
                onChange={event =>
                  setCustomerSearch(event.target.value)
                }
                maxLength={150}
              />
              <button
                type="button"
                className={secondary}
                onClick={findCustomers}
                disabled={saving}
              >
                Search
              </button>
            </div>

            <label className="block text-sm font-medium">
              Customer
              <select
                className={`${input} mt-1`}
                required
                value={form.customer_id}
                onChange={event =>
                  updateForm('customer_id', event.target.value)
                }
              >
                <option value="">Select customer</option>
                {options.customers.map(customer => (
                  <option key={customer.id} value={customer.id}>
                    {customer.full_name}
                    {' — '}
                    {customer.customer_code}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-medium">
              Subject
              <input
                className={`${input} mt-1`}
                required
                maxLength={200}
                value={form.subject}
                onChange={event =>
                  updateForm('subject', event.target.value)
                }
                placeholder="Brief summary of the problem"
              />
            </label>

            <label className="block text-sm font-medium">
              Description
              <textarea
                className={`${input} mt-1`}
                required
                rows={4}
                maxLength={5000}
                value={form.description}
                onChange={event =>
                  updateForm('description', event.target.value)
                }
              />
            </label>

            <div className="grid gap-4 md:grid-cols-3">
              <label className="text-sm font-medium">
                Category
                <select
                  className={`${input} mt-1 capitalize`}
                  value={form.category}
                  onChange={event =>
                    updateForm('category', event.target.value)
                  }
                >
                  {categories.map(item => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-sm font-medium">
                Priority
                <select
                  className={`${input} mt-1 capitalize`}
                  value={form.priority}
                  onChange={event =>
                    updateForm('priority', event.target.value)
                  }
                >
                  {priorities.map(item => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-sm font-medium">
                Assign Staff
                <select
                  className={`${input} mt-1`}
                  value={form.assigned_to}
                  onChange={event =>
                    updateForm('assigned_to', event.target.value)
                  }
                >
                  <option value="">Unassigned</option>
                  {options.staff.map(staff => (
                    <option key={staff.id} value={staff.id}>
                      {staff.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <button
              type="submit"
              className={button}
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Create Ticket'}
            </button>
          </form>
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap gap-3 border-b p-4">
          <div className="flex min-w-52 flex-1 items-center gap-2 rounded-lg border px-3">
            <Search size={18} className="text-slate-400" />
            <input
              className="w-full py-2.5 text-sm outline-none"
              placeholder="Search tickets..."
              aria-label="Search tickets"
              value={search}
              maxLength={150}
              onChange={event =>
                changeFilter(setSearch, event.target.value)
              }
            />
          </div>

          <select
            className="rounded-lg border px-3 text-sm"
            value={status}
            aria-label="Filter status"
            onChange={event =>
              changeFilter(setStatus, event.target.value)
            }
          >
            <option value="">All statuses</option>
            {statuses.map(item => (
              <option key={item} value={item}>
                {readable(item)}
              </option>
            ))}
          </select>

          <select
            className="rounded-lg border px-3 text-sm"
            value={priority}
            aria-label="Filter priority"
            onChange={event =>
              changeFilter(setPriority, event.target.value)
            }
          >
            <option value="">All priorities</option>
            {priorities.map(item => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <button
            type="button"
            className={secondary}
            onClick={refresh}
            aria-label="Refresh tickets"
          >
            <RefreshCw size={18} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-4">Ticket</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Priority</th>
                <th className="p-4">Status</th>
                <th className="p-4">Assigned To</th>
                <th className="p-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center">
                    Loading tickets...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="p-10 text-center text-slate-500"
                  >
                    No support tickets found.
                  </td>
                </tr>
              ) : records.map(ticket => (
                <tr key={ticket.id} className="hover:bg-slate-50">
                  <td className="p-4">
                    <p className="font-semibold text-slate-900">
                      {ticket.subject}
                    </p>
                    <p className="text-xs text-slate-500">
                      {ticket.ticket_code}
                    </p>
                  </td>
                  <td className="p-4">
                    {ticket.customer?.full_name ?? '—'}
                  </td>
                  <td className="p-4">
                    <Badge
                      value={ticket.priority}
                      styles={priorityStyles}
                    />
                  </td>
                  <td className="p-4">
                    <Badge
                      value={ticket.status}
                      styles={statusStyles}
                    />
                  </td>
                  <td className="p-4">
                    {ticket.assignee?.name ?? 'Unassigned'}
                  </td>
                  <td className="p-4">
                    <button
                      type="button"
                      className="font-medium text-blue-600"
                      disabled={saving}
                      onClick={() => openTicket(ticket.id)}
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
            type="button"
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
            type="button"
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

      {selected && (
        <section className="space-y-5 rounded-xl border bg-white p-6">
          <div className="flex justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">
                {selected.ticket_code}
              </p>
              <h2 className="mt-1 text-xl font-bold">
                {selected.subject}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              disabled={saving}
              aria-label="Close ticket details"
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge value={selected.status} styles={statusStyles} />
            <Badge value={selected.priority} styles={priorityStyles} />
          </div>

          <p className="text-sm text-slate-500">
            Customer: {selected.customer?.full_name ?? '—'}
            {' · '}
            Created: {formatDate(selected.created_at)}
          </p>

          <div className="whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm">
            {selected.description}
          </div>

          {selected.resolution && (
            <div className="rounded-lg border border-green-200 bg-green-50 p-4">
              <p className="font-semibold text-green-800">Resolution</p>
              <p className="mt-2 whitespace-pre-wrap text-sm">
                {selected.resolution}
              </p>
            </div>
          )}

          {canManage && selected.status !== 'closed' && (
            <div className="space-y-4 border-t pt-5">
              <h3 className="font-semibold">Ticket Management</h3>

              <div className="grid gap-3 md:grid-cols-3">
                <select
                  className={input}
                  aria-label="Assign staff"
                  value={assignment}
                  onChange={event => setAssignment(event.target.value)}
                >
                  <option value="">Unassigned</option>
                  {options.staff.map(staff => (
                    <option key={staff.id} value={staff.id}>
                      {staff.name}
                    </option>
                  ))}
                </select>

                <select
                  className={`${input} capitalize`}
                  aria-label="Edit priority"
                  value={editPriority}
                  onChange={event =>
                    setEditPriority(event.target.value)
                  }
                >
                  {priorities.map(item => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  className={secondary}
                  onClick={saveAssignment}
                  disabled={
                    saving
                    || (
                      selected.status === 'in_progress'
                      && !assignment
                    )
                  }
                >
                  Save Assignment
                </button>
              </div>

              {selected.status === 'open' && (
                <button
                  type="button"
                  className={button}
                  onClick={() => changeStatus('in_progress')}
                  disabled={saving || !selected.assigned_to}
                >
                  Start Working
                </button>
              )}

              {selected.status === 'in_progress' && (
                <div className="space-y-3">
                  <textarea
                    className={input}
                    rows={3}
                    maxLength={5000}
                    placeholder="Explain how the issue was resolved"
                    value={resolution}
                    onChange={event =>
                      setResolution(event.target.value)
                    }
                  />
                  <button
                    type="button"
                    className={button}
                    disabled={saving || !resolution.trim()}
                    onClick={() => changeStatus('resolved')}
                  >
                    Mark Resolved
                  </button>
                </div>
              )}

              {selected.status === 'resolved' && (
                <div className="flex gap-3">
                  <button
                    type="button"
                    className={secondary}
                    disabled={saving}
                    onClick={() => changeStatus('in_progress')}
                  >
                    Reopen Ticket
                  </button>
                  <button
                    type="button"
                    className={button}
                    disabled={saving}
                    onClick={() => changeStatus('closed')}
                  >
                    Close Ticket
                  </button>
                </div>
              )}

              <div className="space-y-3 border-t pt-4">
                <textarea
                  className={input}
                  rows={3}
                  maxLength={5000}
                  placeholder="Add a support note..."
                  value={note}
                  onChange={event => setNote(event.target.value)}
                />
                <button
                  type="button"
                  className={button}
                  disabled={saving || !note.trim()}
                  onClick={submitNote}
                >
                  Add Note
                </button>
              </div>
            </div>
          )}

          <div className="space-y-3 border-t pt-4">
            <h3 className="font-semibold">Support History</h3>
            {selected.notes?.length ? (
              selected.notes.map(item => (
                <div
                  key={item.id}
                  className="rounded-lg border p-4"
                >
                  <p className="text-xs font-semibold text-slate-500">
                    {item.user?.name ?? 'Former staff member'}
                    {' · '}
                    {formatDate(item.created_at)}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm">
                    {item.message}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">
                No support notes yet.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
