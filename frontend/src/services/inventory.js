import api from './api'

export async function getInventory(params = {}, signal) {
  const response = await api.get('/inventory', {
    params,
    signal,
  })

  return response.data
}

export async function getInventoryAsset(id) {
  const response = await api.get(`/inventory/${id}`)

  return response.data.data
}

export async function getInventoryCustomers(search = '') {
  const response = await api.get('/inventory/customers', {
    params: { search },
  })

  return response.data.data
}

export async function createInventoryAsset(data) {
  const response = await api.post('/inventory', data)

  return response.data
}

export async function transitionInventoryAsset(id, data) {
  const response = await api.post(
    `/inventory/${id}/transition`,
    data
  )

  return response.data
}