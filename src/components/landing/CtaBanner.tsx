import { Link } from 'react-router'
import { LogoMark } from '@/components/common/Logo'
import { ROUTES } from '@/constants/routes'
import { useAuthModal } from '@/hooks/useAuthModal'

// Khối kêu gọi đăng ký cuối landing page. Tài khoản mới bắt đầu với 50 điểm uy tín (BR-02.1).
export default function CtaBanner() {
  const { openModal } = useAuthModal()
  return (
    <section className="container py-10" aria-labelledby="cta-title">
      <div className="relative flex flex-wrap items-center justify-between gap-6 overflow-hidden rounded bg-brand p-8 text-white sm:p-10">
        {/* Biểu tượng Nexus mờ làm nền, đặt sau nội dung và không bắt chuột */}
        <LogoMark size={260} className="pointer-events-none absolute -top-10 left-[45%] text-white opacity-10" />
        <div className="relative">
          <h2 id="cta-title" className="m-0 text-[28px] font-bold sm:text-[32px]">
            Ready to start?
          </h2>
          <p className="mt-1 mb-0 text-base opacity-90">Create a free account and start with 50 reputation points.</p>
        </div>
        <div className="relative flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => openModal('register')}
            className="btn h-11 bg-white px-6 text-action hover:bg-brand-tint cursor-pointer"
          >
            Create account
          </button>
          <Link to={ROUTES.seller} className="btn h-11 border-white px-6 text-white hover:bg-white/10">
            Sell on Nexus
          </Link>
        </div>
      </div>
    </section>
  )
}
