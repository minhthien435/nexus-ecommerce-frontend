import { useCallback, useEffect, useMemo, useState } from 'react'
import { authApi } from '@/api'
import { AuthContext } from './AuthContext'

// Giữ trạng thái đăng nhập cho toàn app.
// status: 'loading' (đang khôi phục phiên) | 'authenticated' | 'guest'
export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState('loading')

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
  const login = useCallback(async (credentials) => {
    await authApi.login(credentials)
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

  const value = useMemo(() => ({ user, status, login, logout, refreshUser }), [user, status, login, logout, refreshUser])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
