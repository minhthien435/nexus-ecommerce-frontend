import { RouterProvider } from 'react-router'
import AuthProvider from '@/contexts/AuthProvider'
import ToastProvider from '@/contexts/ToastProvider'
import { router } from './router'

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </ToastProvider>
  )
}
