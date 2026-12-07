import api from './api'

export async function getInvoices(params = {}, signal) {
  const response = await api.get('/invoices', {
    params,
    signal,
  })

  return response.data
}

export async function getInvoice(id, signal) {
  const response = await api.get(`/invoices/${id}`, {
    signal,
  })

  return response.data.data
}

export async function previewInvoice(data) {
  const response = await api.post(
    '/invoices/preview',
    data
  )

  return response.data.data
}

export async function generateInvoice(data) {
  const response = await api.post(
    '/invoices/generate',
    data
  )

  return response.data
}