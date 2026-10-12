import { Outlet } from 'react-router'
import Logo from '@/components/common/Logo'

// Khung cho Login / Register / Forgot password: chỉ có logo, không có header đầy đủ.
export default function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-16 items-center border-b border-line bg-surface">
        <div className="container">
          <Logo />
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}
