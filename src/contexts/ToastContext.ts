import { createContext } from 'react'

export type ToastType = 'success' | 'error' | 'info'

export interface ToastOptions {
  type?: ToastType
  title?: string
  message?: string
}

export interface ToastContextValue {
  /**
   * showToast({ type: 'success', title: 'Added to cart', message: 'Sony WH-1000XM5' })
   * Cách ngắn: showToast('Đã lưu') hoặc showToast('error', 'Có lỗi xảy ra')
   */
  showToast: (payload: ToastOptions | string, argMessage?: string) => void
}

// Giá trị: { showToast }. Dùng qua hook useToast().
export const ToastContext = createContext<ToastContextValue | null>(null)
