import { RouterProvider } from 'react-router'
import { GoogleOAuthProvider } from '@react-oauth/google'
import AuthProvider from '@/contexts/AuthProvider'
import ToastProvider from '@/contexts/ToastProvider'
import { AuthModalProvider } from '@/contexts/AuthModalContext'
import { router } from './router'

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

export default function App() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <ToastProvider>
        <AuthProvider>
          <AuthModalProvider>
            <RouterProvider router={router} />
          </AuthModalProvider>
        </AuthProvider>
      </ToastProvider>
    </GoogleOAuthProvider>
  )
}

