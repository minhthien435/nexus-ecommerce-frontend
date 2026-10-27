import { Link } from 'react-router'
import Icon from '@/components/common/Icon'
import { ROUTES } from '@/constants/routes'

export type CheckoutStep = 'cart' | 'shipping' | 'payment' | 'confirmation'

interface CheckoutStepsProps {
  currentStep: CheckoutStep
  /** Nút quay lại bên trái thanh tiến trình, ví dụ Checkout → giỏ hàng */
  back?: { to: string; label: string }
}

interface StepItem {
  key: CheckoutStep
  label: string
  stepNumber: number
}

const STEPS: readonly StepItem[] = [
  { key: 'cart', label: '1. Shopping Cart', stepNumber: 1 },
  { key: 'shipping', label: '2. Review & Shipping', stepNumber: 2 },
  { key: 'payment', label: '3. Payment', stepNumber: 3 },
  { key: 'confirmation', label: '4. Confirmation', stepNumber: 4 },
] as const

const STEP_ORDER: Record<CheckoutStep, number> = {
  cart: 1,
  shipping: 2,
  payment: 3,
  confirmation: 4,
}

// Bước đã qua bấm được để quay lại. Chỉ bước giỏ hàng: khi đã sang trang thanh toán thì đơn đã tạo,
// quay lại bước "Review & Shipping" sẽ đặt trùng đơn
const BACK_LINKS: Partial<Record<CheckoutStep, string>> = { cart: ROUTES.cart }

function renderStep(children: React.ReactNode, backLink: string | undefined, label: string) {
  return backLink ? (
    <Link to={backLink} className="flex items-center gap-2 rounded hover:opacity-80 transition-opacity" title={`Back to ${label.slice(3)}`}>
      {children}
    </Link>
  ) : (
    <div className="flex items-center gap-2">{children}</div>
  )
}

export default function CheckoutSteps({ currentStep, back }: CheckoutStepsProps) {
  const currentStepNumber = STEP_ORDER[currentStep]

  return (
    <nav aria-label="Checkout progress" className="mb-6">
      {back && (
        <Link
          to={back.to}
          className="mb-3 inline-flex items-center gap-0.5 text-xs font-semibold text-text-secondary hover:text-action transition-colors"
        >
          <Icon name="chevron_left" className="text-[18px]" />
          {back.label}
        </Link>
      )}
      <ol className="flex items-center justify-between max-w-3xl mx-auto px-2 sm:px-4">
        {STEPS.map((step, index) => {
          const isCompleted = step.stepNumber < currentStepNumber
          const isActive = step.stepNumber === currentStepNumber
          const backLink = isCompleted ? BACK_LINKS[step.key] : undefined
          return (
            <li key={step.key} className="flex-1 flex items-center last:flex-none">
              {/* Bước đã qua có link quay lại */}
              {renderStep(
                <>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                      isCompleted
                        ? 'bg-success text-white'
                        : isActive
                          ? 'bg-action text-white shadow-xs'
                          : 'border border-line text-text-secondary bg-surface'
                    }`}
                  >
                    {isCompleted ? <Icon name="check" className="text-[14px]" /> : step.stepNumber}
                  </span>
                  <span
                    className={`hidden sm:inline text-xs transition-colors ${
                      isActive ? 'font-semibold text-text' : 'text-text-secondary'
                    }`}
                  >
                    {step.label}
                  </span>
                </>,
                backLink,
                step.label,
              )}

              {index < STEPS.length - 1 && (
                <div
                  className={`h-0.5 flex-1 mx-2 sm:mx-4 transition-colors ${
                    step.stepNumber < currentStepNumber ? 'bg-success' : 'bg-line'
                  }`}
                />
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

