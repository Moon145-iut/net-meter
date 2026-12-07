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

export async function getEligibleSubscriptions(signal) {
  const subscriptions = []
  let page = 1

  while (true) {
    const response = await api.get(
      '/invoices/eligible-subscriptions',
      {
        params: {
          page,
          per_page: 100,
        },
        signal,
      }
    )

    const result = response.data

    if (
      !Array.isArray(result.data) ||
      !Number.isInteger(result.last_page)
    ) {
      throw new Error('Invalid subscription response')
    }

    subscriptions.push(...result.data)

    if (page >= result.last_page) break

    page += 1
  }

  return subscriptions
}

export async function previewInvoice(data, signal) {
  const response = await api.post(
    '/invoices/preview',
    data,
    { signal }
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