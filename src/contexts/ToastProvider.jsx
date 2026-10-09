import { useCallback, useMemo, useState } from 'react'
import { ToastContext } from './ToastContext'
import './Toast.css'

const TOAST_DURATION_MS = 3000

// Thông báo nhỏ ở góc màn hình (thêm vào giỏ, đăng ký thành công, lỗi...).
//   const { showToast } = useToast()
//   showToast({ type: 'success', title: 'Added to cart', message: 'Sony WH-1000XM5' })
export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const showToast = useCallback(
    (payload, argMessage) => {
      const id = crypto.randomUUID()
      let toastItem = { type: 'success', title: '', message: '' }

      if (typeof payload === 'string') {
        if (argMessage) {
          toastItem = { type: payload, title: argMessage, message: '' }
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
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast--${toast.type}`}>
            <span className="toast__icon" aria-hidden="true">
              {toast.type === 'error' ? '!' : toast.type === 'info' ? 'i' : '✓'}
            </span>
            <div className="toast__body">
              <strong>{toast.title}</strong>
              {toast.message && <span>{toast.message}</span>}
            </div>
            <button type="button" className="toast__close" aria-label="Close" onClick={() => dismiss(toast.id)}>
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
