import api from './api'

export async function getLifecycleSubscriptions(
  params = {},
  signal
) {
  const response = await api.get(
    '/subscriptions/lifecycle',
    { params, signal }
  )

  return response.data
}

export async function checkSubscriptionActivation(
  id,
  signal
) {
  const response = await api.get(
    `/subscriptions/${id}/activation-check`,
    { signal }
  )

  return response.data.data
}

export async function executeSubscriptionLifecycle(
  id,
  data
) {
  const response = await api.post(
    `/subscriptions/${id}/lifecycle`,
    data
  )

  return response.data
}
