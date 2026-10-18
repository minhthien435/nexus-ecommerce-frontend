import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { ToastContext, type ToastOptions, type ToastType } from './ToastContext'

const TOAST_DURATION_MS = 3000

interface ToastItem {
  id: string
  type: ToastType
  title: string
  message: string
}

// Màu viền trái và icon theo loại thông báo
const TYPE_STYLES: Record<ToastType, { border: string; icon: string; symbol: string }> = {
  success: { border: 'border-l-success', icon: 'bg-success', symbol: '✓' },
  error: { border: 'border-l-danger', icon: 'bg-danger', symbol: '!' },
  info: { border: 'border-l-action', icon: 'bg-action', symbol: 'i' },
}

// Thông báo nhỏ ở góc màn hình (thêm vào giỏ, đăng ký thành công, lỗi...).
//   const { showToast } = useToast()
//   showToast({ type: 'success', title: 'Added to cart', message: 'Sony WH-1000XM5' })
export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const dismiss = useCallback((id: string) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const showToast = useCallback(
    (payload: ToastOptions | string, argMessage?: string) => {
      const id = crypto.randomUUID()
      let toastItem: Omit<ToastItem, 'id'> = { type: 'success', title: '', message: '' }

      if (typeof payload === 'string') {
        if (argMessage) {
          toastItem = { type: payload as ToastType, title: argMessage, message: '' }
        } else {
          toastItem = { type: 'success', title: payload, message: '' }
        }
      } else if (payload && typeof payload === 'object') {
        toastItem = { ...toastItem, ...payload }
      }

      setToasts((list) => [...list.slice(-2), { id, ...toastItem }])
      setTimeout(() => dismiss(id), TOAST_DURATION_MS)
    },
    [dismiss],
  )

  const value = useMemo(() => ({ showToast }), [showToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed top-[88px] right-4 z-[100] flex w-[min(360px,calc(100vw-32px))] flex-col gap-2"
        role="status"
        aria-live="polite"
      >
        {toasts.map((toast) => {
          const style = TYPE_STYLES[toast.type] ?? TYPE_STYLES.success
          return (
            <div
              key={toast.id}
              className={cn(
                'pointer-events-auto flex animate-toast-in items-start gap-2.5 rounded border border-l-4 border-line bg-surface p-3 shadow-[0_1px_2px_rgb(0_0_0/0.06)]',
                style.border,
              )}
            >
              <span
                className={cn('grid size-5 shrink-0 place-items-center rounded-full text-xs font-bold text-white', style.icon)}
                aria-hidden="true"
              >
                {style.symbol}
              </span>
              <div className="flex min-w-0 flex-1 flex-col text-[13px]">
                <strong>{toast.title}</strong>
                {toast.message && <span className="truncate text-muted">{toast.message}</span>}
              </div>
              <button
                type="button"
                className="border-0 bg-transparent px-1 text-lg leading-none text-muted"
                aria-label="Close"
                onClick={() => dismiss(toast.id)}
              >
                ×
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
