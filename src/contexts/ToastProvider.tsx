import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import Icon from '@/components/common/Icon'
import { cn } from '@/lib/utils'
import { ToastContext, type ToastOptions, type ToastType } from './ToastContext'

const TOAST_DURATION_MS = 4000
// Có dòng nội dung thì để lâu hơn cho kịp đọc
const TOAST_WITH_MESSAGE_DURATION_MS = 5500

interface ToastItem {
  id: string
  type: ToastType
  title: string
  message: string
  icon?: string
}

// Icon và màu theo loại: nền nhạt + icon đậm, thanh thời gian cùng màu
const TYPE_STYLES: Record<ToastType, { icon: string; bubble: string; bar: string }> = {
  success: { icon: 'check_circle', bubble: 'bg-success/10 text-success', bar: 'bg-success' },
  warning: { icon: 'warning', bubble: 'bg-amber/15 text-amber-on-white', bar: 'bg-amber' },
  error: { icon: 'error', bubble: 'bg-danger/10 text-danger', bar: 'bg-danger' },
  info: { icon: 'notifications', bubble: 'bg-brand-tint text-action', bar: 'bg-brand' },
  neutral: { icon: 'notifications', bubble: 'bg-canvas text-muted', bar: 'bg-muted' },
}

// Thông báo nhỏ ở góc màn hình (thêm vào giỏ, đăng ký thành công, lỗi...).
//   const { showToast } = useToast()
//   showToast({ type: 'success', title: 'Added to cart', message: 'Sony WH-1000XM5' })
export default function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const dismiss = useCallback((id: string) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const showToast = useCallback((payload: ToastOptions | string, argMessage?: string) => {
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
  }, [])

  const value = useMemo(() => ({ showToast }), [showToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed top-[88px] right-4 z-[100] flex w-[min(380px,calc(100vw-32px))] flex-col gap-2.5"
        role="status"
        aria-live="polite"
      >
        {toasts.map((toast) => (
          <ToastCard key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

// 1 toast: tự đóng sau thời lượng; rê chuột vào thì dừng đếm (thanh thời gian cũng dừng), rời chuột thì chạy tiếp
function ToastCard({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: string) => void }) {
  const style = TYPE_STYLES[toast.type] ?? TYPE_STYLES.success
  const duration = toast.message ? TOAST_WITH_MESSAGE_DURATION_MS : TOAST_DURATION_MS
  const [paused, setPaused] = useState(false)
  const remainingRef = useRef(duration)
  const startedAtRef = useRef(0)

  useEffect(() => {
    if (paused) return
    startedAtRef.current = Date.now()
    const timer = setTimeout(() => onDismiss(toast.id), remainingRef.current)
    return () => {
      clearTimeout(timer)
      remainingRef.current -= Date.now() - startedAtRef.current
    }
  }, [paused, onDismiss, toast.id])

  return (
    <div
      className="pointer-events-auto relative flex animate-toast-in items-start gap-3 overflow-hidden rounded-lg border border-line bg-surface py-3 pr-2 pl-3 shadow-[0_8px_24px_-6px_rgb(17_24_39/0.18),0_2px_6px_rgb(17_24_39/0.06)]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', style.bubble)} aria-hidden="true">
        <Icon name={toast.icon || style.icon} className="text-[20px]" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-0.5">
        <strong className="text-sm leading-5 font-semibold text-ink">{toast.title}</strong>
        {toast.message && <span className="line-clamp-2 text-[13px] leading-[18px] break-words text-muted">{toast.message}</span>}
      </div>
      <button
        type="button"
        className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-muted transition-colors hover:bg-canvas hover:text-ink"
        aria-label="Close"
        onClick={() => onDismiss(toast.id)}
      >
        <Icon name="close" className="text-[18px]" />
      </button>
      <span
        className={cn('absolute inset-x-0 bottom-0 h-[3px] origin-left animate-toast-progress opacity-60', style.bar)}
        style={{ '--toast-duration': `${duration}ms`, animationPlayState: paused ? 'paused' : 'running' } as CSSProperties}
        aria-hidden="true"
      />
    </div>
  )
}
