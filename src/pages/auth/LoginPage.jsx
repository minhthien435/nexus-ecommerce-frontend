import { useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { ROUTES } from '@/constants/routes'
import LoginForm from '@/components/auth/LoginForm'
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
        <div>
          <h2 className="login-page__headline">
            Shop smart.
            <br />
            Bid at the right price.
          </h2>
          <p className="login-page__lead">
            Access thousands of live auctions, authentic goods, and seamless real-time bidding.
          </p>

          <ul className="login-page__points">
            <li className="login-page__point">
              <div className="login-page__point-icon">🔨</div>
              <div>
                <h3 className="login-page__point-title">Transparent auctions</h3>
                <p className="login-page__point-text">
                  Fair live bidding with synchronized countdowns and verified bid ledgers.
                </p>
              </div>
            </li>
            <li className="login-page__point">
              <div className="login-page__point-icon">🛡️</div>
              <div>
                <h3 className="login-page__point-title">Trusted sellers</h3>
                <p className="login-page__point-text">
                  100% verified merchants with escrow buyer protection on every checkout.
                </p>
              </div>
            </li>
            <li className="login-page__point">
              <div className="login-page__point-icon">📦</div>
              <div>
                <h3 className="login-page__point-title">Fast delivery</h3>
                <p className="login-page__point-text">
                  Rapid domestic fulfillment with live shipping tracking.
                </p>
              </div>
            </li>
          </ul>
        </div>
      </section>

      {/* Right 50%: Login Form */}
      <section className="login-page__form">
        <LoginForm />
      </section>
    </div>
  )
}
