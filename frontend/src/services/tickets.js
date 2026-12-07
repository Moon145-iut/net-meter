import api from './api'

export async function getTickets(params = {}, signal) {
  const response = await api.get('/tickets', {
    params,
    signal,
  })

  return response.data
}

export async function getTicketOptions(search = '') {
  const response = await api.get('/tickets/options', {
    params: { search },
  })

  return response.data
}

export async function getTicket(id) {
  const response = await api.get(`/tickets/${id}`)

  return response.data.data
}

export async function createTicket(data) {
  const response = await api.post('/tickets', data)

  return response.data
}

export async function updateTicket(id, data) {
  const response = await api.patch(
    `/tickets/${id}`,
    data
  )

  return response.data
}

export async function transitionTicket(id, data) {
  const response = await api.post(
    `/tickets/${id}/transition`,
    data
  )

  return response.data
}

export async function addTicketNote(id, message) {
  const response = await api.post(
    `/tickets/${id}/notes`,
    { message }
  )

  return response.data
}
