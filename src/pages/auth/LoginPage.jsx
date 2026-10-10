import { useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { ROUTES } from '@/constants/routes'
import LoginForm from '@/components/auth/LoginForm'
import Logo from '@/components/common/Logo'
import './LoginPage.css'

function resolveRedirectPath(from) {
  if (!from) return ROUTES.home

  const path = typeof from === 'string' ? from : from?.pathname || ROUTES.home

  // Chặn redirect về chính các trang auth (tránh lặp vô tận) và URL ngoài độc hại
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
      <div className="login-page__loading">
        <p>Checking session...</p>
      </div>
    )
  }

  return (
    <div className="login-page">
      {/* Left 50%: Brand Panel (Desktop & Tablet) */}
      <section className="login-page__brand">
        <Logo size={160} />
      </section>

      {/* Right 50%: Login Form */}
      <section className="login-page__form">
        <LoginForm />
      </section>
    </div>
  )
}
