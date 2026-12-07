import api from './api'

export async function getPayments(params = {}, signal) {
  const response = await api.get('/payments', {
    params,
    signal,
  })

  return response.data
}

export async function getInvoiceBalance(id, signal) {
  const response = await api.get(
    `/invoices/${id}/balance`,
    { signal }
  )

  return response.data.data
}

export async function previewPayment(data, signal) {
  const response = await api.post(
    '/payments/preview',
    data,
    { signal }
  )

  return response.data.data
}

export async function getEligibleInvoices(params = {}, signal) {
  const response = await api.get(
    '/payments/eligible-invoices',
    {
      params,
      signal,
    }
  )

  return response.data
}

export async function recordPayment(data) {
  const response = await api.post(
    '/payments',
    data
  )

  return response.data
}

export async function getPaymentReceipt(id, signal) {
  const response = await api.get(
    `/payments/${id}/receipt`,
    { signal }
  )

  return response.data.data
}
