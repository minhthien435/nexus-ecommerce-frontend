import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/lib/utils'

// Biểu tượng Nexus, vector hoá từ file logo gốc (THUC_TAP/logo/nexus-logo-goc.jpg)
interface LogoMarkProps {
  size?: number
  className?: string
}

export function LogoMark({ size = 32, className }: LogoMarkProps) {
  return (
    <svg
      className={cn('block shrink-0', className)}
      viewBox="0 0 89.1 100"
      height={size}
      width={Math.round((size * 89.1) / 100)}
      aria-hidden="true"
    >
      <path fill="currentColor" fillRule="evenodd" d="M17.6 0.1L17.4 21.7L0 21.7L0 28.5L13.1 43.8L17.4 39.2L7.7 27.8L17.4 27.8L17.7 38.1L23.8 31.5L23.8 27.8L30.2 27.8L56.4 48.6L46.8 59.9L51 63.8L51.9 63.4L71.9 39.7L82.9 31.4L82.6 36.1L55.8 67.1L60.3 71.1L89 38.2L88.9 21.8L84.6 21.8L71.8 32.4L71.4 0.1L64.6 0.1L49.3 17.8L53.2 21.1L54 21.1L65.5 8.3L65.2 32.5L24.1 0.1L17.6 0.1ZM23.8 14.7L23.8 21.7L32.5 21.7L60.1 43.8L63.8 39.9L50.8 28.9L24 7.7L23.8 14.7ZM28.2 29.5L0 62L0 78L4.8 78.2L17.6 67.9L17.7 100L24.4 100L39.8 82.2L35.2 78.5L23.9 91.4L24 67.5L63.8 99.6L71.2 100L71.5 78.5L88.9 78.4L89.2 61.8L89.1 71.4L75.6 56.5L71.8 61.1L80.7 70.9L81.3 72.3L71.6 72.3L71.4 62L65.4 68.2L65.3 72.2L58.7 72.2L32.7 51.7L42.4 39.9L38.1 36.2L19.6 57.5L6.6 68.6L6.6 63.8L33.4 32.6L28.9 28.9L28.2 29.5ZM28.4 56.7L25.3 60.8L65.1 92.6L65.5 78.5L56.4 78.3L29.2 56.6L28.4 56.7Z" />
    </svg>
  )
}

// Giữ class "nexus-logo" và "nexus-logo__text": trang Login / Forgot password dùng 2 class này
// để đổi logo sang màu trắng và chữ to trên khối màu cam (LoginPage.css, ForgotPasswordPage.css).
interface LogoProps extends LogoMarkProps {
  /** Bấm logo thì về đâu (mặc định Home) */
  to?: string
}

export default function Logo({ size = 32, to = ROUTES.home, className }: LogoProps) {
  const { t } = useTranslation()
  return (
    <Link
      to={to}
      className={cn('nexus-logo inline-flex shrink-0 items-center gap-2 text-brand', className)}
      aria-label={t('logoHome')}
    >
      <LogoMark size={size} />
      <span className="nexus-logo__text text-2xl leading-none font-bold tracking-[-0.02em]">Nexus</span>
    </Link>
  )
}
