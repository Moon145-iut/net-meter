import api from './api'

export async function getCustomers(params = {}, signal) {
  const response = await api.get('/customers', {
    params,
    signal,
  })

  return response.data
}

export async function getCustomer(id) {
  const response = await api.get(`/customers/${id}`)

  return response.data.data
}

export async function createCustomer(data) {
  const response = await api.post('/customers', data)

  return response.data
}

export async function updateCustomer(id, data) {
  const response = await api.patch(`/customers/${id}`, data)

  return response.data
}

export async function archiveCustomer(id) {
  const response = await api.delete(`/customers/${id}`)

  return response.data
}
