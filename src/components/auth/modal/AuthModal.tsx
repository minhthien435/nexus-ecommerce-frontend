import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { useAuthModal } from '@/hooks/useAuthModal'
import { afterLoginPath } from '@/constants/staff'
import type { User } from '@/types'
import { LogoMark } from '@/components/common/Logo'
import ModalLoginForm from './ModalLoginForm'
import ModalRegisterForm from './ModalRegisterForm'
import ModalForgotPassword from './ModalForgotPassword'

export default function AuthModal() {
  const { t } = useTranslation('auth')
  const { isOpen, view, authData, closeModal } = useAuthModal()
  const navigate = useNavigate()

  // Prevent background body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen])

  // Handle escape key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        closeModal()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, closeModal])

  if (!isOpen) return null

  // Success handler: Close modal, quay lại trang đã bị chặn (redirectTo); không có thì Admin vào Admin console,
  // role khác về /home (afterLoginPath). Nhận user từ form vì useAuth().user lúc này chưa kịp cập nhật
  const handleAuthSuccess = (user: User) => {
    const target = authData.redirectTo
    // Chỉ nhận đường dẫn nội bộ, chặn //evil.com và URL có scheme
    const safe = target && target.startsWith('/') && !target.startsWith('//') && !target.includes('://')
    closeModal()
    navigate(safe ? target : afterLoginPath(user.roles), { replace: true })
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      {/* Blurred Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-md transition-opacity duration-300"
        onClick={closeModal}
        aria-hidden="true"
      />

      {/* Centered Modal Card Container */}
      <div
        className={`relative z-10 flex flex-col w-full my-auto animate-fade-in transition-all duration-200 ${
          view === 'register' ? 'max-w-[600px]' : 'max-w-[500px]'
        }`}
      >
        <div
          className="relative w-full rounded-2xl border border-line bg-surface text-text shadow-2xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close Button */}
          <button
            type="button"
            onClick={closeModal}
            className="absolute right-4 top-4 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-surface-secondary text-text-secondary hover:text-text hover:bg-line transition-colors cursor-pointer"
            aria-label={t('common.closeDialog')}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>

          {/* Logo Badge inside popup at the top */}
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

          {view === 'login' && <ModalLoginForm onSuccess={handleAuthSuccess} />}
          {view === 'register' && <ModalRegisterForm onSuccess={handleAuthSuccess} />}
          {(view === 'forgot-password' || view === 'verify-otp' || view === 'reset-password') && (
            <ModalForgotPassword />
          )}
        </div>
      </div>
    </div>
  )
}
