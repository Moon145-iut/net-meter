import api from './api'

export async function runRevenueGuardScan() {
  const response = await api.post(
    '/revenueguard/scan',
    {},
    { timeout: 120000 }
  )

  return response.data.data
}

export async function getRevenueGuardHistory(page = 1) {
  const response = await api.get('/revenueguard/history', {
    params: { page },
  })

  return response.data
}

export async function getRevenueGuardScan(id) {
  const response = await api.get(
    `/revenueguard/history/${id}`
  )

  return response.data.data
}

export async function getRevenueGuardFindings(params = {}) {
  const response = await api.get('/revenueguard/findings', {
    params,
  })

  return response.data
}

export async function updateRevenueGuardFinding(id, data) {
  const response = await api.patch(
    `/revenueguard/findings/${id}`,
    data
  )

  return response.data.data
}
