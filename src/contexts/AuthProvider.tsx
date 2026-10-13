import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { authApi } from '@/api'
import type { LoginBody, User } from '@/types'
import { AuthContext, type AuthStatus } from './AuthContext'

// Giữ trạng thái đăng nhập cho toàn app.
// status: 'loading' (đang khôi phục phiên) | 'authenticated' | 'guest'
export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')

  useEffect(() => {
    let active = true
    authApi.restoreSession().then((me) => {
      if (!active) return
      setUser(me)
      setStatus(me ? 'authenticated' : 'guest')
    })

    // http client bắn sự kiện này khi refresh token hết hạn
    const handleExpired = () => {
      setUser(null)
      setStatus('guest')
    }
    window.addEventListener('auth:expired', handleExpired)
    return () => {
      active = false
      window.removeEventListener('auth:expired', handleExpired)
    }
  }, [])

  // Issue 3: form Login gọi hàm này. Lỗi (ApiError) được ném ra để form hiển thị.
  const login = useCallback(async (credentials: LoginBody) => {
    await authApi.login(credentials)
    const me = await authApi.getMe()
    setUser(me)
    setStatus('authenticated')
    return me
  }, [])

  const loginWithGoogle = useCallback(async (credential: string) => {
    await authApi.loginWithGoogle(credential)
    const me = await authApi.getMe()
    setUser(me)
    setStatus('authenticated')
    return me
  }, [])

  // Issue 2: gọi API logout rồi xóa trạng thái ở FE, kể cả khi API lỗi
  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      setUser(null)
      setStatus('guest')
    }
  }, [])

  const refreshUser = useCallback(async () => {
    const me = await authApi.getMe()
    setUser(me)
    return me
  }, [])

  const value = useMemo(
    () => ({ user, status, login, loginWithGoogle, logout, refreshUser }),
    [user, status, login, loginWithGoogle, logout, refreshUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
