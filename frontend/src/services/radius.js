import api from './api'

export async function getRadiusAccounts(
  params = {},
  signal
) {
  const response = await api.get('/radius/accounts', {
    params,
    signal,
  })

  if (!Array.isArray(response.data?.data)) {
    throw new Error('Invalid RADIUS accounts response')
  }

  return response.data
}

export async function getRadiusGroups() {
  const response = await api.get('/radius/groups')
  return response.data
}

export async function getRadiusSessions(
  params = {},
  signal
) {
  const response = await api.get('/radius/sessions', {
    params,
    signal,
  })

  return response.data
}

export async function getActiveRadiusSessions(
  params = {}
) {
  const response = await api.get(
    '/radius/sessions/active',
    { params }
  )

  return response.data
}

export async function getRadiusStatistics() {
  const response = await api.get('/radius/statistics')
  return response.data
}

export async function getRadiusHealth() {
  const response = await api.get('/radius/health', {
    validateStatus: status =>
      status === 200 || status === 503,
  })

  return response.data
}