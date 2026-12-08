import { useEffect, useState } from 'react'

import {
  ShieldAlert,
  ScanLine,
  RefreshCw,
  History,
  Search,
  X,
} from 'lucide-react'

import {
  runRevenueGuardScan,
  getRevenueGuardHistory,
  getRevenueGuardScan,
  getRevenueGuardFindings,
  updateRevenueGuardFinding,
} from '../services/revenueguard'

const panel =
  'rounded-xl border border-slate-200 bg-white p-5'

const input =
  'rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500'

const primary =
  'rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50'

const secondary =
  'rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-40'

const colors = {
  critical: 'bg-red-100 text-red-700',
  high: 'bg-orange-100 text-orange-700',
  medium: 'bg-amber-100 text-amber-700',
  low: 'bg-slate-100 text-slate-600',
  open: 'bg-red-100 text-red-700',
  acknowledged: 'bg-amber-100 text-amber-700',
  resolved: 'bg-green-100 text-green-700',
}

const transitions = {
  open: [['acknowledged', 'Acknowledge']],
  acknowledged: [
    ['resolved', 'Mark Resolved'],
    ['open', 'Reopen'],
  ],
  resolved: [['open', 'Reopen']],
}

function Badge({ value }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
        colors[value] ?? 'bg-slate-100'
      }`}
    >
      {value}
    </span>
  )
}

function money(value, currency) {
  if (value === null || value === undefined) {
    return 'Unquantified'
  }

  return Number(value).toLocaleString('en-BD', {
    style: 'currency',
    currency: currency || 'BDT',
  })
}

function errorMessage(error) {
  return Object.values(
    error.response?.data?.errors ?? {}
  ).flat().join(' ')
    || error.response?.data?.message
    || 'Unable to complete the operation.'
}

function Pagination({ page, lastPage, onChange, disabled }) {
  return (
    <div className="flex items-center justify-end gap-3 pt-4 text-sm">
      <button
        type="button"
        className={secondary}
        disabled={disabled || page <= 1}
        onClick={() => onChange(page - 1)}
      >
        Previous
      </button>

      <span>
        Page {page} of {lastPage || 1}
      </span>

      <button
        type="button"
        className={secondary}
        disabled={disabled || page >= lastPage}
        onClick={() => onChange(page + 1)}
      >
        Next
      </button>
    </div>
  )
}

export default function RevenueGuard() {
  const [history, setHistory] = useState({})
  const [findings, setFindings] = useState({})

  const [result, setResult] = useState(null)
  const [selected, setSelected] = useState(null)

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [severity, setSeverity] = useState('')

  const [historyPage, setHistoryPage] = useState(1)
  const [findingPage, setFindingPage] = useState(1)
  const [snapshotPage, setSnapshotPage] = useState(1)

  const [revision, setRevision] = useState(0)

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const [historyData, findingData] = await Promise.all([
          getRevenueGuardHistory(historyPage),
          getRevenueGuardFindings({
            search: search || undefined,
            status: status || undefined,
            severity: severity || undefined,
            page: findingPage,
          }),
        ])

        if (!active) return

        setHistory(historyData)
        setFindings(findingData)
        setError('')
      } catch (requestError) {
        if (active) {
          setError(errorMessage(requestError))
          setHistory({})
          setFindings({})
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => {
      active = false
    }
  }, [
    historyPage,
    findingPage,
    search,
    status,
    severity,
    revision,
  ])

  function refresh() {
    setLoading(true)
    setRevision(value => value + 1)
  }

  function updateFilter(setter, value) {
    setLoading(true)
    setFindingPage(1)
    setter(value)
  }

  function clearMessages() {
    setError('')
    setSuccess('')
  }

  async function runScan() {
    if (busy || !history.can_manage) return

    setBusy(true)
    clearMessages()

    try {
      const data = await runRevenueGuardScan()

      setResult(data)
      setSnapshotPage(1)
      setSelected(null)
      setHistoryPage(1)
      setFindingPage(1)
      setSuccess(`Scan #${data.scan_id} completed successfully.`)
      refresh()
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  async function openScan(id) {
    if (busy) return

    setBusy(true)
    clearMessages()

    try {
      const data = await getRevenueGuardScan(id)

      setResult(data)
      setSnapshotPage(1)
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  async function changeStatus(nextStatus) {
    if (
      busy
      || !selected
      || !history.can_manage
      || !note.trim()
    ) return

    setBusy(true)
    clearMessages()

    try {
      const updated = await updateRevenueGuardFinding(
        selected.id,
        {
          status: nextStatus,
          note: note.trim(),
        }
      )

      setSelected(updated)
      setNote('')
      setSuccess('Finding updated successfully.')
      setFindingPage(1)
      refresh()
    } catch (requestError) {
      setError(errorMessage(requestError))
    } finally {
      setBusy(false)
    }
  }

  const summary = history.summary ?? {}
  const scanRows = result?.findings ?? []
  const snapshotLastPage = Math.max(
    1,
    Math.ceil(scanRows.length / 15)
  )
  const visibleSnapshot = scanRows.slice(
    (snapshotPage - 1) * 15,
    snapshotPage * 15
  )

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Revenue Assurance
          </p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">
            RevenueGuard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Financial and network anomaly monitoring.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            className={secondary}
            disabled={busy || loading}
            onClick={refresh}
            aria-label="Refresh dashboard"
          >
            <RefreshCw size={18} />
          </button>

          {history.can_manage && (
            <button
              type="button"
              className={primary}
              disabled={busy}
              onClick={runScan}
            >
              <span className="flex items-center gap-2">
                <ScanLine size={18} />
                {busy ? 'Processing...' : 'Run Scan'}
              </span>
            </button>
          )}
        </div>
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

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ['Total Scans', summary.total_scans],
          ['Open Findings', summary.open],
          ['Acknowledged', summary.acknowledged],
          ['Resolved', summary.resolved],
        ].map(([label, value]) => (
          <div key={label} className={panel}>
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-3 text-3xl font-bold">
              {loading ? '—' : value ?? 0}
            </p>
          </div>
        ))}
      </div>

      <section className={panel}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="mr-auto text-lg font-semibold">
            Tracked Findings
          </h2>

          <div className="flex items-center gap-2 rounded-lg border px-3">
            <Search size={17} className="text-slate-400" />
            <input
              className="py-2.5 text-sm outline-none"
              placeholder="Search findings..."
              aria-label="Search findings"
              maxLength={150}
              value={search}
              onChange={event =>
                updateFilter(setSearch, event.target.value)
              }
            />
          </div>

          <select
            className={input}
            aria-label="Filter severity"
            value={severity}
            onChange={event =>
              updateFilter(setSeverity, event.target.value)
            }
          >
            <option value="">All Severities</option>
            {['critical', 'high', 'medium', 'low'].map(item => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            className={input}
            aria-label="Filter status"
            value={status}
            onChange={event =>
              updateFilter(setStatus, event.target.value)
            }
          >
            <option value="">All Statuses</option>
            {['open', 'acknowledged', 'resolved'].map(item => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-3">Finding</th>
                <th className="p-3">Severity</th>
                <th className="p-3">Status</th>
                <th className="p-3">Occurrences</th>
                <th className="p-3">Latest Scan</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center">
                    Loading findings...
                  </td>
                </tr>
              ) : !(findings.data ?? []).length ? (
                <tr>
                  <td
                    colSpan={6}
                    className="p-8 text-center text-slate-500"
                  >
                    No matching findings.
                  </td>
                </tr>
              ) : findings.data.map(item => (
                <tr key={item.id}>
                  <td className="p-3">
                    <p className="font-semibold">{item.title}</p>
                    <p className="text-xs text-slate-500">
                      {item.code}
                      {' · '}
                      {item.entity_type} #{item.entity_id}
                    </p>
                  </td>
                  <td className="p-3">
                    <Badge value={item.severity} />
                  </td>
                  <td className="p-3">
                    <Badge value={item.status} />
                  </td>
                  <td className="p-3">{item.occurrence_count}</td>
                  <td className="p-3 text-xs">
                    {Number(item.last_scan_id)
                      === Number(history.latest_scan_id)
                      ? 'Detected'
                      : 'Not detected'}
                  </td>
                  <td className="p-3">
                    <button
                      type="button"
                      className="font-medium text-blue-600"
                      disabled={busy}
                      onClick={() => {
                        setSelected(item)
                        setNote('')
                      }}
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Pagination
          page={findingPage}
          lastPage={findings.last_page ?? 1}
          disabled={loading || busy}
          onChange={value => {
            setLoading(true)
            setFindingPage(value)
          }}
        />
      </section>

      {selected && (
        <section className={`${panel} space-y-4`}>
          <div className="flex justify-between gap-3">
            <div>
              <p className="text-xs text-slate-500">{selected.code}</p>
              <h2 className="text-xl font-semibold">
                {selected.title}
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close finding"
              disabled={busy}
              onClick={() => setSelected(null)}
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <Badge value={selected.severity} />
            <Badge value={selected.status} />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {[
              ['Occurrences', selected.occurrence_count],
              ['First Scan', selected.first_scan_id],
              ['Last Scan', selected.last_scan_id],
              ['First Seen', selected.first_seen_at],
              ['Last Seen', selected.last_seen_at],
              [
                'Financial Amount',
                money(selected.amount, selected.currency),
              ],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="mt-1 text-sm font-semibold">{value}</p>
              </div>
            ))}
          </div>

          <div className="rounded-lg bg-slate-50 p-4">
            <h3 className="font-semibold">Detection Evidence</h3>
            <p className="mt-2 text-sm">{selected.evidence}</p>
          </div>

          <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
            <h3 className="font-semibold text-blue-800">
              Recommended Action
            </h3>
            <p className="mt-2 text-sm text-blue-900">
              {selected.recommendation}
            </p>
          </div>

          {selected.review_note && (
            <div className="rounded-lg border p-4">
              <h3 className="font-semibold">Latest Review Note</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm">
                {selected.review_note}
              </p>
            </div>
          )}

          {history.can_manage && (
            <div className="space-y-3 border-t pt-4">
              <label
                className="block text-sm font-semibold"
                htmlFor="revenueguard-review-note"
              >
                Review or Resolution Note
              </label>
              <textarea
                id="revenueguard-review-note"
                className={`${input} w-full`}
                rows={3}
                maxLength={2000}
                value={note}
                onChange={event => setNote(event.target.value)}
                placeholder="Record the investigation or corrective action..."
              />
              <div className="flex flex-wrap gap-2">
                {(transitions[selected.status] ?? []).map(
                  ([value, label]) => (
                    <button
                      type="button"
                      key={value}
                      className={primary}
                      disabled={busy || !note.trim()}
                      onClick={() => changeStatus(value)}
                    >
                      {label}
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          <p className="text-xs text-slate-500">
            Changing a finding status does not modify the underlying
            financial or network records.
          </p>
        </section>
      )}

      <section className={panel}>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <History size={20} />
          Scan History
        </h2>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="p-3">Scan</th>
                <th className="p-3">Date</th>
                <th className="p-3">Findings</th>
                <th className="p-3">Critical</th>
                <th className="p-3">Risk Points</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center">
                    Loading scan history...
                  </td>
                </tr>
              ) : !(history.data ?? []).length ? (
                <tr>
                  <td
                    colSpan={6}
                    className="p-8 text-center text-slate-500"
                  >
                    No completed scans.
                  </td>
                </tr>
              ) : history.data.map(scan => (
                <tr key={scan.id}>
                  <td className="p-3 font-semibold">#{scan.id}</td>
                  <td className="p-3">{scan.created_at}</td>
                  <td className="p-3">{scan.total_findings}</td>
                  <td className="p-3 text-red-600">{scan.critical}</td>
                  <td className="p-3">{scan.risk_points}</td>
                  <td className="p-3">
                    <button
                      type="button"
                      className="font-medium text-blue-600"
                      disabled={busy}
                      onClick={() => openScan(scan.id)}
                    >
                      View Report
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Pagination
          page={historyPage}
          lastPage={history.last_page ?? 1}
          disabled={loading || busy}
          onChange={value => {
            setLoading(true)
            setHistoryPage(value)
          }}
        />
      </section>

      {result && (
        <section className={`${panel} space-y-5`}>
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xl font-semibold">
              <ShieldAlert size={20} />
              Scan Report #{result.scan_id}
            </h2>
            <button
              type="button"
              aria-label="Close report"
              disabled={busy}
              onClick={() => setResult(null)}
            >
              <X size={20} />
            </button>
          </div>

          <p className="text-xs text-slate-500">
            As of: {result.as_of}
            {' · '}
            Engine: {result.engine_version}
            {' · '}
            Historical snapshot
          </p>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Findings', result.summary.total_findings],
              ['Critical', result.summary.critical],
              ['Risk Points', result.summary.risk_points],
              ['Reopened', result.reopened_findings],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-slate-50 p-4">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="mt-2 text-xl font-bold">{value ?? 0}</p>
              </div>
            ))}
          </div>

          <div className="rounded-lg border p-4">
            <h3 className="font-semibold">
              Outstanding Overdue Balances
            </h3>
            {Object.entries(
              result.summary.overdue_by_currency ?? {}
            ).length ? (
              Object.entries(result.summary.overdue_by_currency)
                .map(([currency, amount]) => (
                  <p
                    key={currency}
                    className="mt-2 text-xl font-bold text-red-600"
                  >
                    {money(amount, currency)}
                  </p>
                ))
            ) : (
              <p className="mt-2 text-sm text-slate-500">
                No overdue balance detected.
              </p>
            )}
            <p className="mt-2 text-xs text-slate-500">
              Historical overdue balances, not confirmed revenue losses.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ['Subscriptions', result.summary.subscriptions_scanned],
              ['Invoices', result.summary.invoices_scanned],
              ['Payments', result.summary.payments_scanned],
              [
                'RADIUS Accounts',
                result.summary.radius_accounts_scanned,
              ],
              ['Equipment', result.summary.assets_scanned],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border p-3">
                <p className="text-xs text-slate-500">{label}</p>
                <p className="mt-2 font-bold">{value ?? 0}</p>
              </div>
            ))}
          </div>

          <h3 className="font-semibold">Findings at Time of Scan</h3>

          {!visibleSnapshot.length && (
            <p className="text-sm text-slate-500">
              No anomalies detected in this scan.
            </p>
          )}

          {visibleSnapshot.map(item => (
            <div
              key={item.finding_id}
              className="space-y-2 rounded-lg border p-4"
            >
              <div className="flex flex-wrap justify-between gap-2">
                <h4 className="font-semibold">
                  {item.code} — {item.title}
                </h4>
                <Badge value={item.severity} />
              </div>
              <p className="text-xs text-slate-500">
                {item.entity_type} #{item.entity_id}
              </p>
              <p className="text-sm">{item.evidence}</p>
              <p className="text-sm text-blue-700">
                {item.recommendation}
              </p>
              <p className="text-xs text-slate-500">
                Status at scan: {item.status_at_scan}
                {' · '}
                Occurrence: {item.occurrence_count}
              </p>
            </div>
          ))}

          <Pagination
            page={snapshotPage}
            lastPage={snapshotLastPage}
            onChange={setSnapshotPage}
            disabled={busy}
          />
        </section>
      )}
    </div>
  )
}
