import { createContext } from 'react'

// Giá trị: { user, status, login, logout, refreshUser }. Dùng qua hook useAuth().
export const AuthContext = createContext(null)
