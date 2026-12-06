import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: {
    Accept: 'application/json',
  },
})

const automationApi = axios.create({
  baseURL: '/automation',
  timeout: 15000,
  headers: {
    Accept: 'application/json',
  },
})

const healthOptions = {
  validateStatus: (status) =>
    status === 200 || status === 503,
}

function validateHealthResponse(response) {
  const data = response.data

  if (
    !data ||
    typeof data !== 'object' ||
    typeof data.status !== 'string' ||
    !data.services
  ) {
    throw new Error('Invalid health API response')
  }

  return data
}

export async function getSystemHealth() {
  const response = await api.get('/health', healthOptions)
  return validateHealthResponse(response)
}

export async function getAutomationHealth() {
  const response = await automationApi.get('/health', healthOptions)
  return validateHealthResponse(response)
}

export { automationApi }
export default api