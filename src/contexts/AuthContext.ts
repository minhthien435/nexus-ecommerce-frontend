import { createContext } from 'react'
import type { LoginBody, User } from '@/types'

/** 'loading' (đang khôi phục phiên) | 'authenticated' | 'guest' */
export type AuthStatus = 'loading' | 'authenticated' | 'guest'

export interface AuthContextValue {
  user: User | null
  status: AuthStatus
  login: (credentials: LoginBody) => Promise<User>
  loginWithGoogle: (credential: string) => Promise<User>
  logout: () => Promise<void>
  refreshUser: () => Promise<User>
  /** Cập nhật user đang giữ bằng dữ liệu API vừa trả (vd. PATCH /users/profile), không gọi lại /auth/me */
  updateUser: (changes: Partial<User>) => void
}

// Giá trị: { user, status, login, logout, refreshUser }. Dùng qua hook useAuth().
export const AuthContext = createContext<AuthContextValue | null>(null)
