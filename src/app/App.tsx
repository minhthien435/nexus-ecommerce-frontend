import { RouterProvider } from 'react-router'
import { GoogleOAuthProvider } from '@react-oauth/google'
import AuthProvider from '@/contexts/AuthProvider'
import CartProvider from '@/contexts/CartProvider'
import ToastProvider from '@/contexts/ToastProvider'
import { AuthModalProvider } from '@/contexts/AuthModalContext'
import { router } from './router'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

export default function App() {
  // locale="en": nút Google cùng ngôn ngữ với giao diện (không theo ngôn ngữ trình duyệt)
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID} locale="en">
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <AuthModalProvider>
              <RouterProvider router={router} />
            </AuthModalProvider>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </GoogleOAuthProvider>
  )
}

