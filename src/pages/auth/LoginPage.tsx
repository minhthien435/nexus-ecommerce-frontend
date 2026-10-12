import { useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { ROUTES } from '@/constants/routes'
import LoginForm from '@/components/auth/LoginForm'
import Logo from '@/components/common/Logo'

function resolveRedirectPath(from: unknown): string {
  if (!from) return ROUTES.home

  const path =
    typeof from === 'string' ? from : (from as { pathname?: string } | null)?.pathname || ROUTES.home

  // Chặn redirect về chính các trang auth và URL ngoài độc hại
  if (
    path === ROUTES.login ||
    path === ROUTES.register ||
    path === ROUTES.forgotPassword ||
    path.startsWith('//') ||
    path.includes('://')
  ) {
    return ROUTES.home
  }

  return path
}

export default function LoginPage() {
  const { status } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    if (status === 'authenticated') {
      const destination = resolveRedirectPath(location.state?.from)
      navigate(destination, { replace: true })
    }
  }, [status, navigate, location.state])

  if (status === 'loading') {
    return (
      <div className="my-12 text-center text-text-secondary">
        <p>Checking session...</p>
      </div>
    )
  }

  return (
    <div className="flex w-full max-w-[960px] mx-auto overflow-hidden border border-border rounded bg-surface shadow-xs">
      {/* Left 50%: Login Form */}
      <section className="flex flex-1 items-center justify-center p-6 md:p-10">
        <LoginForm />
      </section>

      {/* Right 50%: Brand Panel (Desktop & Tablet) */}
      <section className="hidden md:flex flex-1 flex-col items-center justify-center p-8 bg-brand text-white">
        <div className="flex flex-col items-center gap-6 animate-float">
          <Logo size={160} className="text-white flex-col gap-6" />
        </div>
      </section>
    </div>
  )
}
