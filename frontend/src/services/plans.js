import api from './api'

export async function getInternetPlans(
  params = {},
  signal
) {
  const response = await api.get('/internet-plans', {
    params,
    signal,
  })

  return response.data
}

export async function getActiveInternetPlans(signal) {
  return getInternetPlans({
    is_active: 1,
    per_page: 100,
  }, signal)
}

export async function getInternetPlan(id) {
  const response = await api.get(
    `/internet-plans/${id}`
  )

  return response.data.data
}

export async function updateInternetPlan(id, data) {
  const response = await api.patch(
    `/internet-plans/${id}`,
    data
  )

  return response.data
}
