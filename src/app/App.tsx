import { RouterProvider } from 'react-router'
import AuthProvider from '@/contexts/AuthProvider'
import ToastProvider from '@/contexts/ToastProvider'
import { AuthModalProvider } from '@/contexts/AuthModalContext'
import { router } from './router'

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AuthModalProvider>
          <RouterProvider router={router} />
        </AuthModalProvider>
      </AuthProvider>
    </ToastProvider>
  )
}

