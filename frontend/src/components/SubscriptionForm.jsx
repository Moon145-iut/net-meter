import { useEffect, useRef, useState } from 'react'

import {
  LoaderCircle,
  Save,
  ArrowLeft,
} from 'lucide-react'

import api from '../services/api'

import {
  createSubscription,
  updateSubscription,
} from '../services/subscriptions'

const inputStyle =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500'

const billingMonths = {
  monthly: 1,
  quarterly: 3,
  yearly: 12,
}

function todayDate() {
  const date = new Date()

  return new Date(
    date.getTime() - date.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10)
}

function formatMoney(value, currency = 'BDT') {
  return new Intl.NumberFormat('en-BD', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(Number(value ?? 0))
}

// Retrieve all pages of a paginated API response.

async function getAllRecords(url, filters, signal) {
  const records = []
  let page = 1

  while (true) {
    const response = await api.get(url, {
      params: {
        ...filters,
        page,
        per_page: 100,
      },
      signal,
    })

    const result = response.data

    if (!Array.isArray(result.data)) {
      throw new Error('Invalid API response')
    }

    records.push(...result.data)

    if (page >= result.last_page) break

    page += 1
  }

  return records
}

export default function SubscriptionForm({
  subscription,
  onClose,
  onSuccess,
}) {
  const isEditing = Boolean(subscription?.id)

  const originalDate = subscription?.start_date
    ? String(subscription.start_date).slice(0, 10)
    : todayDate()

  const [customers, setCustomers] = useState([])
  const [plans, setPlans] = useState([])

  const [loading, setLoading] = useState(!isEditing)
  const [loadError, setLoadError] = useState('')

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [errors, setErrors] = useState({})

  const submitting = useRef(false)

  const [form, setForm] = useState({
    customer_id: subscription?.customer_id ?? '',
    internet_plan_id: subscription?.internet_plan_id ?? '',
    billing_cycle: subscription?.billing_cycle ?? 'monthly',
    start_date: originalDate,
    service_address: subscription?.service_address ?? '',
    notes: subscription?.notes ?? '',
  })

  // Load active customers and commercial plans.

  useEffect(() => {
    if (isEditing) return

    const controller = new AbortController()
    let active = true

    async function loadOptions() {
      try {
        const [customerRecords, planRecords] =
          await Promise.all([
            getAllRecords(
              '/customers',
              { status: 'active' },
              controller.signal
            ),

            getAllRecords(
              '/internet-plans',
              { is_active: 1 },
              controller.signal
            ),
          ])

        if (!active) return

        setCustomers(customerRecords)
        setPlans(planRecords)

      } catch (err) {
        if (!active || controller.signal.aborted) return

        const status = err.response?.status

        setLoadError(
          status === 403
            ? 'You do not have permission to retrieve customers or plans.'
            : 'Unable to load customers or internet plans.'
        )

      } finally {
        if (active) setLoading(false)
      }
    }

    loadOptions()

    return () => {
      active = false
      controller.abort()
    }

  }, [isEditing])

  const selectedCustomer = customers.find(
    customer =>
      String(customer.id) === String(form.customer_id)
  )

  const selectedPlan = plans.find(
    plan =>
      String(plan.id) === String(form.internet_plan_id)
  )

  const monthlyFee = Number(
    isEditing
      ? subscription.agreed_monthly_fee
      : selectedPlan?.monthly_fee ?? 0
  )

  const installationFee = Number(
    isEditing
      ? subscription.installation_fee
      : selectedPlan?.installation_fee ?? 0
  )

  const currency = isEditing
    ? subscription.currency ?? 'BDT'
    : selectedPlan?.currency ?? 'BDT'

  const recurringFee =
    monthlyFee * billingMonths[form.billing_cycle]

  const initialCharges =
    recurringFee + installationFee

  function changeField(event) {
    const { name, value } = event.target

    setForm(previous => ({
      ...previous,
      [name]: value,
    }))

    setErrors(previous => ({
      ...previous,
      [name]: undefined,
    }))
  }

  function selectCustomer(event) {
    const id = event.target.value

    const customer = customers.find(
      item => String(item.id) === id
    )

    setForm(previous => ({
      ...previous,
      customer_id: id,
      service_address: customer?.address ?? '',
    }))

    setErrors(previous => ({
      ...previous,
      customer_id: undefined,
      service_address: undefined,
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (submitting.current || loading || loadError) return

    submitting.current = true

    setSaving(true)
    setError('')
    setErrors({})

    try {
      let response

      if (isEditing) {

        const payload = {
          billing_cycle: form.billing_cycle,
          notes: form.notes.trim() || null,
        }

        if (form.start_date !== originalDate) {
          payload.start_date = form.start_date
        }

        if (
          form.service_address !== subscription.service_address
        ) {
          payload.service_address =
            form.service_address.trim()
        }

        response = await updateSubscription(
          subscription.id,
          payload
        )

      } else {

        const payload = {
          customer_id: Number(form.customer_id),
          internet_plan_id: Number(form.internet_plan_id),
          billing_cycle: form.billing_cycle,
          start_date: form.start_date,
          service_address:
            form.service_address.trim() || null,
          notes: form.notes.trim() || null,
        }

        response = await createSubscription(payload)
      }

      onSuccess(response.message)

    } catch (err) {
      const status = err.response?.status

      if (status === 422) {
        setErrors(err.response.data.errors ?? {})
        setError('Please correct the validation errors.')

      } else if (status === 403) {
        setError('You do not have permission to save subscriptions.')

      } else if (status === 409) {
        setError('This subscription can no longer be modified.')

      } else if (status === 419) {
        setError('Security session expired. Refresh and try again.')

      } else {
        setError(
          'Unable to save subscription. Check the directory before retrying.'
        )
      }

    } finally {
      submitting.current = false
      setSaving(false)
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

      {/* Form header */}

      <div className="flex items-center justify-between border-b border-slate-100 pb-4">

        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {isEditing
              ? 'Edit Subscription'
              : 'New Subscription'}
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            {isEditing
              ? 'Update a pending subscription.'
              : 'Assign an internet package to a customer.'}
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={onClose}
          className="flex items-center gap-2 text-sm text-slate-500"
        >
          <ArrowLeft size={17} />
          Back
        </button>

      </div>

      {loading && (
        <div className="flex items-center justify-center gap-3 py-16">
          <LoaderCircle
            size={24}
            className="animate-spin text-blue-600"
          />

          Loading customers and plans...
        </div>
      )}

      {loadError && (
        <div role="alert" className="mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {!loading && !loadError && (

        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-5"
        >

          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">

              <p>{error}</p>

              {Object.entries(errors).map(([field, messages]) => (
                messages?.[0] && (
                  <p key={field} className="mt-1">
                    {messages[0]}
                  </p>
                )
              ))}

            </div>
          )}

          {/* Customer selection */}

          <div>
            <label
              htmlFor="subscription-customer"
              className="text-sm font-medium text-slate-700"
            >
              Customer *
            </label>

            {isEditing ? (

              <div className="mt-1 rounded-lg bg-slate-100 p-3 text-sm">
                {subscription.customer?.full_name ?? 'Customer'}
                {' — '}
                {subscription.customer?.customer_code}
              </div>

            ) : (

              <select
                id="subscription-customer"
                name="customer_id"
                value={form.customer_id}
                onChange={selectCustomer}
                required
                disabled={saving}
                className={inputStyle}
              >
                <option value="">Select Customer</option>

                {customers.map(customer => (
                  <option key={customer.id} value={customer.id}>
                    {customer.full_name}
                    {' — '}
                    {customer.customer_code}
                  </option>
                ))}

              </select>
            )}

            {!isEditing && selectedCustomer && (
              <p className="mt-2 text-xs text-slate-500">
                Phone: {selectedCustomer.phone ?? '—'}
              </p>
            )}
          </div>

          {/* Internet plan selection */}

          <div>
            <label
              htmlFor="subscription-plan"
              className="text-sm font-medium text-slate-700"
            >
              Internet Plan *
            </label>

            {isEditing ? (

              <div className="mt-1 rounded-lg bg-slate-100 p-3 text-sm">
                {subscription.internet_plan?.name ?? 'Internet Plan'}
              </div>

            ) : (

              <select
                id="subscription-plan"
                name="internet_plan_id"
                value={form.internet_plan_id}
                onChange={changeField}
                required
                disabled={saving}
                className={inputStyle}
              >
                <option value="">Select Internet Plan</option>

                {plans.map(plan => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name}
                    {' — '}
                    {plan.download_mbps} Mbps
                    {' — '}
                    {formatMoney(plan.monthly_fee, plan.currency)}
                  </option>
                ))}

              </select>
            )}
          </div>

          {/* Billing cycle and date */}

          <div className="grid gap-4 md:grid-cols-2">

            <div>
              <label
                htmlFor="subscription-cycle"
                className="text-sm font-medium text-slate-700"
              >
                Billing Cycle *
              </label>

              <select
                id="subscription-cycle"
                name="billing_cycle"
                value={form.billing_cycle}
                onChange={changeField}
                disabled={saving}
                required
                className={inputStyle}
              >
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="subscription-date"
                className="text-sm font-medium text-slate-700"
              >
                Start Date *
              </label>

              <input
                id="subscription-date"
                type="date"
                name="start_date"
                value={form.start_date}
                min={
                  isEditing && form.start_date === originalDate
                    ? undefined
                    : todayDate()
                }
                onChange={changeField}
                required
                disabled={saving}
                className={inputStyle}
              />
            </div>

          </div>

          {/* Service address */}

          <div>
            <label
              htmlFor="subscription-address"
              className="text-sm font-medium text-slate-700"
            >
              Service Address
            </label>

            <textarea
              id="subscription-address"
              name="service_address"
              rows={3}
              maxLength={2000}
              value={form.service_address}
              onChange={changeField}
              required={isEditing}
              disabled={saving}
              placeholder="Defaults to customer's registered address"
              className={inputStyle}
            />
          </div>

          {/* Notes */}

          <div>
            <label
              htmlFor="subscription-notes"
              className="text-sm font-medium text-slate-700"
            >
              Notes
            </label>

            <textarea
              id="subscription-notes"
              name="notes"
              rows={3}
              maxLength={5000}
              value={form.notes}
              onChange={changeField}
              disabled={saving}
              placeholder="Optional installation or service notes"
              className={inputStyle}
            />
          </div>

          {/* Pricing summary */}

          {(selectedPlan || isEditing) && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-5">

              <h3 className="font-semibold text-slate-900">
                Pricing Summary
              </h3>

              <div className="flex justify-between text-sm">
                <span className="text-slate-500">
                  Agreed Monthly Fee
                </span>

                <strong>
                  {formatMoney(monthlyFee, currency)}
                </strong>
              </div>

              <div className="flex justify-between text-sm">
                <span className="text-slate-500">
                  Recurring Billing Amount
                </span>

                <strong>
                  {formatMoney(recurringFee, currency)}
                </strong>
              </div>

              <div className="flex justify-between text-sm">
                <span className="text-slate-500">
                  Installation Fee
                </span>

                <strong>
                  {formatMoney(installationFee, currency)}
                </strong>
              </div>

              <div className="flex justify-between border-t border-slate-200 pt-4">

                <span className="font-medium">
                  Estimated Initial Charges
                </span>

                <strong className="text-xl text-blue-600">
                  {formatMoney(initialCharges, currency)}
                </strong>

              </div>

              <p className="text-xs text-slate-500">
                Final pricing is determined by the backend.
                This estimate excludes taxes and adjustments.
              </p>

            </div>
          )}

          {!isEditing && (
            <p className="text-xs text-slate-500">
              New subscriptions remain pending until network
              provisioning is completed. The subscription code
              and RADIUS username are generated automatically.
            </p>
          )}

          {/* Submit buttons */}

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">

            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm text-slate-600"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={
                saving ||
                (!isEditing && (!selectedCustomer || !selectedPlan))
              }
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >

              {saving
                ? <LoaderCircle size={17} className="animate-spin" />
                : <Save size={17} />}

              {saving
                ? 'Saving...'
                : isEditing
                  ? 'Save Changes'
                  : 'Create Subscription'}

            </button>

          </div>

        </form>
      )}

    </section>
  )
}