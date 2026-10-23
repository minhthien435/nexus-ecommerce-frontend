import Icon from '@/components/common/Icon'

export type CheckoutStep = 'cart' | 'shipping' | 'payment' | 'confirmation'

interface CheckoutStepsProps {
  currentStep: CheckoutStep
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

export default function CheckoutSteps({ currentStep }: CheckoutStepsProps) {
  const currentStepNumber = STEP_ORDER[currentStep]

  return (
    <nav aria-label="Checkout progress" className="mb-6">
      <ol className="flex items-center justify-between max-w-3xl mx-auto px-2 sm:px-4">
        {STEPS.map((step, index) => {
          const isCompleted = step.stepNumber < currentStepNumber
          const isActive = step.stepNumber === currentStepNumber

          return (
            <li key={step.key} className="flex-1 flex items-center last:flex-none">
              <div className="flex items-center gap-2">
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
              </div>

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

