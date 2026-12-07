import { useState } from 'react'

import {
  createCustomer,
  updateCustomer,
} from '../services/customers'

const fields = [
  {
    name: 'full_name',
    label: 'Full Name',
    required: true,
    maxLength: 150,
  },
  {
    name: 'email',
    label: 'Email Address',
    type: 'email',
    maxLength: 150,
  },
  {
    name: 'phone',
    label: 'Phone Number',
    type: 'tel',
    required: true,
    maxLength: 30,
  },
  {
    name: 'alternate_phone',
    label: 'Alternate Phone',
    type: 'tel',
    maxLength: 30,
  },
  {
    name: 'area',
    label: 'Area',
    maxLength: 100,
  },
  {
    name: 'city',
    label: 'City',
    maxLength: 100,
  },
]

const inputStyle =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500'

export default function CustomerForm({
  customer,
  onClose,
  onSuccess,
}) {
  const isEditing = Boolean(customer?.id)

  const [form, setForm] = useState({
    full_name: customer?.full_name ?? '',
    email: customer?.email ?? '',
    phone: customer?.phone ?? '',
    alternate_phone: customer?.alternate_phone ?? '',
    address: customer?.address ?? '',
    area: customer?.area ?? '',
    city: customer?.city ?? '',
    status: customer?.status ?? 'active',
    notes: customer?.notes ?? '',
  })

  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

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

  async function handleSubmit(event) {
    event.preventDefault()

    if (saving) return

    setSaving(true)
    setError('')
    setErrors({})

    const payload = Object.fromEntries(
      Object.entries(form).map(([key, value]) => [
        key,
        typeof value === 'string'
          ? value.trim() || null
          : value,
      ])
    )

    try {
      let response

      if (isEditing) {
        response = await updateCustomer(
          customer.id,
          payload
        )
      } else {
        response = await createCustomer(payload)
      }

      onSuccess(response.message)

    } catch (err) {
      const status = err.response?.status

      if (status === 422) {
        setErrors(err.response.data.errors ?? {})
        setError('Please correct the highlighted fields.')

      } else if (status === 403) {
        setError('You do not have permission to save customers.')

      } else if (status === 419) {
        setError('Security session expired. Refresh and try again.')

      } else {
        setError('Unable to save customer. Please try again.')
      }

    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">

      <div className="flex items-center justify-between border-b border-slate-100 pb-4">

        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {isEditing ? 'Edit Customer' : 'Add Customer'}
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            {isEditing
              ? 'Update existing customer information.'
              : 'Register a new ISP customer.'}
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={onClose}
          className="text-sm text-slate-500 hover:text-slate-900"
        >
          Close
        </button>

      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="mt-5 space-y-5"
      >

        <div className="grid gap-4 md:grid-cols-2">

          {fields.map(field => (
            <div key={field.name}>

              <label
                htmlFor={`customer-${field.name}`}
                className="text-sm font-medium text-slate-700"
              >
                {field.label}
                {field.required && ' *'}
              </label>

              <input
                id={`customer-${field.name}`}
                name={field.name}
                type={field.type ?? 'text'}
                value={form[field.name]}
                onChange={changeField}
                required={field.required}
                maxLength={field.maxLength}
                disabled={saving}
                className={inputStyle}
              />

              {errors[field.name]?.[0] && (
                <p className="mt-1 text-xs text-red-600">
                  {errors[field.name][0]}
                </p>
              )}

            </div>
          ))}

        </div>

        <div>
          <label
            htmlFor="customer-address"
            className="text-sm font-medium text-slate-700"
          >
            Address *
          </label>

          <textarea
            id="customer-address"
            name="address"
            value={form.address}
            onChange={changeField}
            rows={3}
            maxLength={2000}
            required
            disabled={saving}
            className={inputStyle}
          />

          {errors.address?.[0] && (
            <p className="mt-1 text-xs text-red-600">
              {errors.address[0]}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="customer-status"
            className="text-sm font-medium text-slate-700"
          >
            Customer Status
          </label>

          <select
            id="customer-status"
            name="status"
            value={form.status}
            onChange={changeField}
            disabled={saving}
            className={inputStyle}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
          </select>

          {errors.status?.[0] && (
            <p className="mt-1 text-xs text-red-600">
              {errors.status[0]}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="customer-notes"
            className="text-sm font-medium text-slate-700"
          >
            Notes
          </label>

          <textarea
            id="customer-notes"
            name="notes"
            value={form.notes}
            onChange={changeField}
            rows={3}
            maxLength={5000}
            disabled={saving}
            className={inputStyle}
          />

          {errors.notes?.[0] && (
            <p className="mt-1 text-xs text-red-600">
              {errors.notes[0]}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm text-slate-600"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving
              ? 'Saving...'
              : isEditing
                ? 'Save Changes'
                : 'Create Customer'}
          </button>

        </div>

      </form>

    </section>
  )
}
