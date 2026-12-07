import api from './api'

export async function getBillingOverview(
  params = {},
  signal
) {
  const response = await api.get(
    '/invoices/billing-overview',
    {
      params,
      signal,
    }
  )

  return response.data
}
