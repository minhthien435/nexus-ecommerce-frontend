import { RouterProvider } from 'react-router'
import { GoogleOAuthProvider } from '@react-oauth/google'
import AuthProvider from '@/contexts/AuthProvider'
import CartProvider from '@/contexts/CartProvider'
import ChatProvider from '@/contexts/ChatProvider'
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
              {/* Widget chat (Trợ lý AI + Tin nhắn Shop): cần đăng nhập, toast, popup đăng nhập */}
              <ChatProvider>
                <RouterProvider router={router} />
              </ChatProvider>
            </AuthModalProvider>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </GoogleOAuthProvider>
  )
}

