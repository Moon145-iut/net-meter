import { useEffect, useState } from 'react'

import { AuthContext } from './AuthContext'

import {
  loginUser,
  logoutUser,
  getCurrentUser,
} from '../services/auth'

import api from '../services/api'

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')

  // Restore the existing session after page refresh.
  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function restoreSession() {
      try {
        const currentUser = await getCurrentUser(
          controller.signal
        )

        if (!currentUser?.id) {
          throw new Error('Invalid authentication response')
        }

        if (active) {
          setUser(currentUser)
          setSessionError('')
        }

      } catch (error) {
        if (!active) return

        setUser(null)

        if (error.response?.status !== 401) {
          setSessionError(
            'Unable to verify your session. Check the backend.'
          )
        }

      } finally {
        if (active) setLoading(false)
      }
    }

    restoreSession()

    return () => {
      active = false
      controller.abort()
    }
  }, [])

  // Handle expired sessions.
  useEffect(() => {
    const interceptor = api.interceptors.response.use(
      response => response,

      error => {
        if (error.response?.status === 401) {
          setUser(null)
        }

        return Promise.reject(error)
      }
    )

    return () => {
      api.interceptors.response.eject(interceptor)
    }
  }, [])

  async function login(email, password) {
    const currentUser = await loginUser(email, password)

    if (!currentUser?.id) {
      throw new Error('Invalid login response')
    }

    setUser(currentUser)
    setSessionError('')

    return currentUser
  }

  async function logout() {
    try {
      await logoutUser()
    } catch (error) {
      if (error.response?.status !== 401) {
        throw error
      }
    }

    setUser(null)
    setSessionError('')
  }

  function hasPermission(permission) {
    return user?.permissions?.includes(permission) ?? false
  }

  function hasRole(role) {
    return user?.roles?.includes(role) ?? false
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        sessionError,
        isAuthenticated: Boolean(user),
        login,
        logout,
        hasPermission,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}