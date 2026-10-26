import { Outlet } from 'react-router'
import PageScrollRestoration from '@/components/layout/PageScrollRestoration'
import Logo from '@/components/common/Logo'
import { ROUTES } from '@/constants/routes'

// Khung cho Login / Register / Forgot password: chỉ có logo, không có header đầy đủ.
export default function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-16 items-center border-b border-line bg-surface">
        <div className="page-container">
          <Logo to={ROUTES.landing} />
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <Outlet />
        <PageScrollRestoration />
      </main>
    </div>
  )
}
