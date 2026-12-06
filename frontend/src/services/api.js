import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,

  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

export async function getSystemHealth() {
  const response = await api.get('/health', {
    validateStatus: (status) =>
      status === 200 || status === 503,
  })

  return response.data
}

export default api