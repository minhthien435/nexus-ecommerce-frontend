import { useContext } from 'react'
import { AuthContext } from '@/contexts/AuthContext'

// const { user, status, login, logout, refreshUser } = useAuth()
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth phải được dùng bên trong <AuthProvider>')
  return context
}
