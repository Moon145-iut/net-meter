import api from './api'

export async function getSubscriptions(params = {}, signal) {
  const response = await api.get('/subscriptions', {
    params,
    signal,
  })

  return response.data
}

export async function getSubscription(id) {
  const response = await api.get(`/subscriptions/${id}`)
  return response.data.data
}

export async function createSubscription(data) {
  const response = await api.post('/subscriptions', data)
  return response.data
}

export async function updateSubscription(id, data) {
  const response = await api.patch(`/subscriptions/${id}`, data)
  return response.data
}

export async function cancelSubscription(id) {
  const response = await api.post(`/subscriptions/${id}/cancel`)
  return response.data
}