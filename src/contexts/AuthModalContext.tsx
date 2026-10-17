import { createContext, useState, useCallback, useMemo, type ReactNode } from 'react'

export type AuthModalView = 'login' | 'register' | 'forgot-password' | 'verify-otp' | 'reset-password'

/** Dữ liệu truyền giữa các bước trong popup (luồng quên mật khẩu) */
export interface AuthModalData {
  email?: string
  resetToken?: string
  /** Trang cần quay lại sau khi đăng nhập thành công (mặc định về /home) */
  redirectTo?: string
}

export interface AuthModalContextValue {
  isOpen: boolean
  view: AuthModalView
  authData: AuthModalData
  openModal: (initialView?: AuthModalView, initialData?: AuthModalData) => void
  closeModal: () => void
  setView: (view: AuthModalView) => void
  updateAuthData: (newData: AuthModalData) => void
}

const AuthModalContext = createContext<AuthModalContextValue>({
  isOpen: false,
  view: 'login',
  authData: {},
  openModal: () => {},
  closeModal: () => {},
  setView: () => {},
  updateAuthData: () => {},
})

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const [view, setView] = useState<AuthModalView>('login')
  const [authData, setAuthData] = useState<AuthModalData>({})

  const openModal = useCallback((initialView: AuthModalView = 'login', initialData: AuthModalData = {}) => {
    setView(initialView)
    setAuthData(initialData)
    setIsOpen(true)
  }, [])

  const closeModal = useCallback(() => {
    setIsOpen(false)
  }, [])

  const updateAuthData = useCallback((newData: AuthModalData) => {
    setAuthData((prev) => ({ ...prev, ...newData }))
  }, [])

  const value = useMemo(
    () => ({
      isOpen,
      view,
      authData,
      openModal,
      closeModal,
      setView,
      updateAuthData,
    }),
    [isOpen, view, authData, openModal, closeModal, updateAuthData],
  )

  return <AuthModalContext.Provider value={value}>{children}</AuthModalContext.Provider>
}

export { AuthModalContext }
