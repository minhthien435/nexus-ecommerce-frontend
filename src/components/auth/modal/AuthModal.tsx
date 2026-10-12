import { useEffect } from 'react'
import { useNavigate } from 'react-router'
import { useAuthModal } from '@/hooks/useAuthModal'
import { ROUTES } from '@/constants/routes'
import { LogoMark } from '@/components/common/Logo'
import ModalLoginForm from './ModalLoginForm'
import ModalRegisterForm from './ModalRegisterForm'
import ModalForgotPassword from './ModalForgotPassword'

export default function AuthModal() {
  const { isOpen, view, closeModal } = useAuthModal()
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

  // Success handler: Close modal and redirect directly to /home
  const handleAuthSuccess = () => {
    closeModal()
    navigate(ROUTES.home, { replace: true })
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

      {/* Centered Modal Container: Rounded Rectangle with Border, Shadow, Auto-scroll */}
      <div
        className="relative z-10 flex w-full max-w-[960px] max-h-[90vh] overflow-hidden rounded-2xl border border-line bg-surface text-text shadow-2xl animate-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={closeModal}
          className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-surface-secondary text-text-secondary hover:text-text hover:bg-line transition-colors cursor-pointer"
          aria-label="Close dialog"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        {/* Left Area: Dynamic Form with Auto-scroll protection */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-10 max-h-[90vh]">
          {view === 'login' && <ModalLoginForm onSuccess={handleAuthSuccess} />}
          {view === 'register' && <ModalRegisterForm onSuccess={handleAuthSuccess} />}
          {(view === 'forgot-password' || view === 'verify-otp' || view === 'reset-password') && (
            <ModalForgotPassword />
          )}
        </div>

        {/* Right Area: Brand Showcase Panel (Desktop/Tablet) */}
        <div className="hidden md:flex w-[40%] flex-col items-center justify-center bg-brand text-white p-8 relative overflow-hidden select-none">
          <div className="absolute -top-12 -right-12 h-44 w-44 rounded-full bg-white/5 blur-2xl" />
          <div className="absolute -bottom-12 -left-12 h-44 w-44 rounded-full bg-white/5 blur-2xl" />

          <div className="relative z-10 flex flex-col items-center text-center gap-6">
            <div className="text-white flex flex-col items-center gap-4">
              <LogoMark size={110} className="text-white drop-shadow-md" />
              <span className="text-3xl font-extrabold tracking-tight text-white drop-shadow-xs">Nexus</span>
            </div>
            <div>
              <h3 className="text-xl font-bold tracking-tight text-white m-0">Nexus Marketplace</h3>
              <p className="mt-2 text-xs text-white/80 max-w-[220px] leading-relaxed">
                Vietnam&apos;s premier platform for transparent live auctions and verified commerce.
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs text-white/90">
              <span className="live-dot" />
              <span>Real-time bidding &amp; verified sellers</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
