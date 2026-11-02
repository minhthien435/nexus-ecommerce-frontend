import { Link } from 'react-router'
import Icon from '@/components/common/Icon'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/lib/utils'

export type CheckoutStep = 'cart' | 'shipping' | 'payment' | 'confirmation'

interface CheckoutStepsProps {
  currentStep: CheckoutStep
  /** Bước hiện tại cũng đã xong (trang kết quả khi đặt / trả thành công): hiện dấu tick thay cho số */
  complete?: boolean
  /** Nút quay lại phía trên thanh tiến trình: link (Checkout → giỏ hàng) hoặc nút bấm (Payment → mở khung xem lại đơn) */
  back?: { label: string } & ({ to: string } | { onClick: () => void })
  /** Action tuỳ biến khi click vào một bước đã qua (ví dụ huỷ đơn tạm để quay lại Review & Shipping) */
  onStepClick?: Partial<Record<CheckoutStep, () => void>>
}

// Số bước nằm trong vòng tròn, nhãn không ghi số nữa (tránh "4  4. Confirmation")
const STEPS: readonly { key: CheckoutStep; label: string }[] = [
  { key: 'cart', label: 'Shopping Cart' },
  { key: 'shipping', label: 'Review & Shipping' },
  { key: 'payment', label: 'Payment' },
  { key: 'confirmation', label: 'Confirmation' },
]

// Chỉ cho phép 2 bước đầu click quay lại:
// 1. Shopping Cart: quay lại trang giỏ hàng (/cart)
// 2. Review & Shipping: vì đơn đã được tạo và hàng đang giữ chỗ, click sẽ mở trang
//    Đơn hàng (/account/orders?status=PENDING_PAYMENT) để xem chi tiết, thanh toán tiếp hoặc hủy đơn
// Bước Payment và Confirmation: không gán link tự do vì bắt buộc phải qua luồng thanh toán bảo mật
const BACK_LINKS: Partial<Record<CheckoutStep, string>> = {
  cart: ROUTES.cart,
  shipping: `${ROUTES.account.orders}?status=PENDING_PAYMENT`,
}

const STEP_BODY = 'relative z-10 flex flex-col items-center gap-1.5'
const BACK_CLASS = 'mb-3 inline-flex items-center gap-0.5 text-xs font-semibold text-text-secondary hover:text-action transition-colors'

// Mỗi bước 1 cột bằng nhau, nhãn dưới vòng tròn: các đoạn nối luôn dài bằng nhau dù nhãn dài ngắn khác nhau
export default function CheckoutSteps({ currentStep, complete = false, back, onStepClick }: CheckoutStepsProps) {
  const current = STEPS.findIndex((step) => step.key === currentStep)

  return (
    <nav aria-label="Checkout progress" className="mb-6">
      {back &&
        ('to' in back ? (
          <Link to={back.to} className={BACK_CLASS}>
            <Icon name="chevron_left" className="text-[18px]" />
            {back.label}
          </Link>
        ) : (
          <button type="button" onClick={back.onClick} className={cn(BACK_CLASS, 'cursor-pointer border-0 bg-transparent p-0')}>
            <Icon name="chevron_left" className="text-[18px]" />
            {back.label}
          </button>
        ))}
      <ol className="m-0 grid max-w-3xl list-none grid-cols-4 p-0 mx-auto">
        {STEPS.map((step, index) => {
          const isCompleted = index < current || (index === current && complete)
          const isActive = index === current && !complete
          const customClick = index < current ? onStepClick?.[step.key] : undefined
          const backLink = index < current && !customClick ? BACK_LINKS[step.key] : undefined

          const body = (
            <>
              <span
                className={cn(
                  'flex size-7 items-center justify-center rounded-full text-xs font-bold transition-colors',
                  isCompleted ? 'bg-success text-white' : isActive ? 'bg-action text-white shadow-xs' : 'border border-line bg-surface text-text-secondary',
                )}
              >
                {isCompleted ? <Icon name="check" className="text-[16px]" /> : index + 1}
              </span>
              <span
                className={cn(
                  'px-1 text-center text-[11px] leading-tight sm:text-xs transition-colors',
                  isActive || (isCompleted && index === current) ? 'font-semibold text-text' : 'text-text-secondary',
                  (backLink || customClick) && 'group-hover:text-action group-hover:underline',
                )}
              >
                {step.label}
              </span>
            </>
          )
          return (
            <li key={step.key} className="relative flex justify-center" aria-current={index === current ? 'step' : undefined}>
              {/* Đoạn nối từ tâm bước trước tới tâm bước này, xanh khi bước trước đã xong */}
              {index > 0 && (
                <span
                  aria-hidden="true"
                  className={cn('absolute top-3.5 right-1/2 left-[-50%] h-0.5 -translate-y-1/2 transition-colors', index <= current ? 'bg-success' : 'bg-line')}
                />
              )}
              {customClick ? (
                <button
                  type="button"
                  onClick={customClick}
                  className={cn(STEP_BODY, 'group rounded transition-opacity hover:opacity-90 cursor-pointer border-0 bg-transparent p-0')}
                  title={`Back to ${step.label}`}
                >
                  {body}
                </button>
              ) : backLink ? (
                <Link
                  to={backLink}
                  className={cn(STEP_BODY, 'group rounded transition-opacity hover:opacity-90 cursor-pointer')}
                  title={step.key === 'shipping' ? 'View pending orders and shipping details' : `Back to ${step.label}`}
                >
                  {body}
                </Link>
              ) : (
                <div className={STEP_BODY}>{body}</div>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
