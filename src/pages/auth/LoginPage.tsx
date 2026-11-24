import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useLocation } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { ROUTES } from '@/constants/routes'
import { afterLoginPath } from '@/constants/staff'
import type { Role } from '@/types'
import LoginForm from '@/components/auth/LoginForm'
import { LogoMark } from '@/components/common/Logo'

// Không bị chặn ở trang nào (from rỗng): Admin vào Admin console, role khác về Home (afterLoginPath)
function resolveRedirectPath(from: unknown, roles: readonly Role[] = []): string {
  if (!from) return afterLoginPath(roles)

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
  const { t } = useTranslation('auth')
  const { status, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    if (status === 'authenticated') {
      const destination = resolveRedirectPath(location.state?.from, user?.roles)
      navigate(destination, { replace: true })
    }
  }, [status, user, navigate, location.state])

  if (status === 'loading') {
    return (
      <div className="my-12 text-center text-text-secondary">
        <p>{t('common.checkingSession')}</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center w-full max-w-[500px] mx-auto animate-fade-in my-6">
      {/* Centered Login Card */}
      <div className="w-full rounded-2xl border border-line bg-surface text-text shadow-xl p-6 sm:p-8">
        {/* Logo Badge inside card at the top */}
        <div className="flex flex-col items-center mb-5">
          <div className="flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-stone-900 border border-stone-800 text-white shadow-xs select-none">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-white shadow-2xs">
              <LogoMark size={14} />
            </div>
            <div className="flex flex-col text-left leading-tight">
              <span className="text-xs font-bold tracking-wider text-white uppercase">NEXUS</span>
              <span className="text-[8px] font-semibold tracking-widest text-stone-300 uppercase">ECOMMERCE</span>
            </div>
          </div>
        </div>

        <LoginForm />
      </div>
    </div>
  )
}
