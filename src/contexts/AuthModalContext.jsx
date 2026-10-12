import { createContext, useState, useCallback, useMemo } from 'react'


const AuthModalContext = createContext({
  isOpen: false,
  view: 'login', // 'login' | 'register' | 'forgot-password' | 'verify-otp' | 'reset-password'
  authData: {},
  openModal: () => {},
  closeModal: () => {},
  setView: () => {},
  updateAuthData: () => {},
})

export function AuthModalProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false)
  const [view, setView] = useState('login')
  const [authData, setAuthData] = useState({})

  const openModal = useCallback((initialView = 'login', initialData = {}) => {
    setView(initialView)
    setAuthData(initialData)
    setIsOpen(true)
  }, [])

  const closeModal = useCallback(() => {
    setIsOpen(false)
  }, [])

  const updateAuthData = useCallback((newData) => {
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

