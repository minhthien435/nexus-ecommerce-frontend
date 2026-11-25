import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { authApi } from '@/api'
import { tokenStore } from '@/api/client/tokenStore'
import { useToast } from '@/hooks/useToast'
import i18n from '@/i18n'
import type { LoginBody, User } from '@/types'
import { accountLanguageToApply, storeLanguage } from '@/utils/language'
import { AuthContext, type AuthStatus } from './AuthContext'

// Khôi phục phiên đúng MỘT lần mỗi lần tải trang. Ở chế độ dev, StrictMode chạy effect 2 lần;
// nếu gọi restoreSession 2 lần sẽ gửi 2 yêu cầu refresh cùng một token và BE huỷ cả phiên.
let sessionRestore: Promise<User | null> | null = null

// Chrome có thể tải trước trang khi người dùng đang gõ địa chỉ (prerender). Nếu khôi phục phiên lúc đó rồi
// trang bị bỏ, BE đã xoay token mà trình duyệt chưa chắc nhận cookie mới. Đợi tới khi trang thật sự được mở.
function whenPageIsShown(): Promise<void> {
  const doc = document as Document & { prerendering?: boolean }
  if (!doc.prerendering) return Promise.resolve()
  return new Promise((resolve) => doc.addEventListener('prerenderingchange', () => resolve(), { once: true }))
}

// Vừa đăng nhập / mở lại phiên: tài khoản đã chọn ngôn ngữ (preferredLanguage, BE ca5d07b) thì giao diện theo
// tài khoản và lưu luôn trên máy. null (chưa chọn) thì giữ ngôn ngữ đang dùng. Không áp dụng ở refreshUser để
// lần lưu ngôn ngữ bị lỗi không kéo giao diện về ngôn ngữ cũ.
function adoptAccountLanguage(me: User | null) {
  const next = accountLanguageToApply(me?.preferredLanguage, i18n.resolvedLanguage ?? i18n.language)
  if (!next) return
  storeLanguage(next)
  void i18n.changeLanguage(next)
}

const initialStatus = (): AuthStatus => (tokenStore.mightHaveSession() ? 'loading' : 'guest')

// Giữ trạng thái đăng nhập cho toàn app.
// status: 'loading' (đang khôi phục phiên) | 'authenticated' | 'guest'
export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  // Máy chưa từng đăng nhập (không có cờ phiên): là khách ngay từ lần vẽ đầu, không gọi refresh,
  // và trang chỉ dành cho thành viên (Home) chuyển hướng luôn, không kịp gọi API của nó.
  const [status, setStatus] = useState<AuthStatus>(initialStatus)
  const { showToast } = useToast()

  const statusRef = useRef<AuthStatus>(status)
  useEffect(() => {
    statusRef.current = status
  }, [status])

  useEffect(() => {
    let active = true
    sessionRestore ??= tokenStore.mightHaveSession()
      ? whenPageIsShown().then(() => authApi.restoreSession())
      : Promise.resolve(null)
    sessionRestore.then((me) => {
      if (!active) return
      adoptAccountLanguage(me)
      setUser(me)
      setStatus(me ? 'authenticated' : 'guest')
    })

    // http client bắn sự kiện này khi refresh token hết hạn
    const handleExpired = () => {
      if (statusRef.current === 'authenticated') {
        showToast({
          type: 'warning',
          icon: 'lock_clock',
          title: i18n.t('session.expiredTitle'),
          message: i18n.t('session.expired'),
        })
      }
      setUser(null)
      setStatus('guest')
    }
    window.addEventListener('auth:expired', handleExpired)
    return () => {
      active = false
      window.removeEventListener('auth:expired', handleExpired)
    }
  }, [showToast])

  // Issue 3: form Login gọi hàm này. Lỗi (ApiError) được ném ra để form hiển thị.
  const login = useCallback(async (credentials: LoginBody) => {
    await authApi.login(credentials)
    const me = await authApi.getMe()
    adoptAccountLanguage(me)
    setUser(me)
    setStatus('authenticated')
    return me
  }, [])

  const loginWithGoogle = useCallback(async (credential: string) => {
    await authApi.loginWithGoogle(credential)
    const me = await authApi.getMe()
    adoptAccountLanguage(me)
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

  const updateUser = useCallback((changes: Partial<User>) => {
    setUser((current) => (current ? { ...current, ...changes } : current))
  }, [])

  const value = useMemo(
    () => ({ user, status, login, loginWithGoogle, logout, refreshUser, updateUser }),
    [user, status, login, loginWithGoogle, logout, refreshUser, updateUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
