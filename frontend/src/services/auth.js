import axios from 'axios'

const authApi = axios.create({
  baseURL: '/',
  timeout: 10000,
  withCredentials: true,
  withXSRFToken: true,

  headers: {
    Accept: 'application/json',
  },
})

export async function loginUser(email, password) {
  await authApi.get('/sanctum/csrf-cookie')

  const response = await authApi.post('/api/auth/login', {
    email,
    password,
  })

  return response.data.user
}

export async function getCurrentUser(signal) {
  const response = await authApi.get('/api/auth/me', {
    signal,
  })

  return response.data.user
}

export async function logoutUser() {
  await authApi.get('/sanctum/csrf-cookie')

  const response = await authApi.post('/api/auth/logout')

  return response.data
}