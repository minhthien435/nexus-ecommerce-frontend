// Khởi tạo i18n trước mọi component (đặt ở đây thay vì main.tsx)
import '@/i18n'
import { RouterProvider } from 'react-router'
import { GoogleOAuthProvider } from '@react-oauth/google'
import AuthProvider from '@/contexts/AuthProvider'
import CartProvider from '@/contexts/CartProvider'
import ChatProvider from '@/contexts/ChatProvider'
import NotificationProvider from '@/contexts/NotificationProvider'
import ToastProvider from '@/contexts/ToastProvider'
import WishlistProvider from '@/contexts/WishlistProvider'
import { AuthModalProvider } from '@/contexts/AuthModalContext'
import { useLanguage } from '@/hooks/useLanguage'
import { router } from './router'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

export default function App() {
  const { language } = useLanguage()
  // Nút Google cùng ngôn ngữ với giao diện (không theo ngôn ngữ trình duyệt)
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID} locale={language}>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <AuthModalProvider>
              <WishlistProvider>
                {/* Widget chat (Trợ lý AI + Tin nhắn Shop): cần đăng nhập, toast, popup đăng nhập */}
                <ChatProvider>
                  {/* Thông báo trong app: chuông trên Header + trang /account/notifications */}
                  <NotificationProvider>
                    <RouterProvider router={router} />
                  </NotificationProvider>
                </ChatProvider>
              </WishlistProvider>
            </AuthModalProvider>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </GoogleOAuthProvider>
  )
}

