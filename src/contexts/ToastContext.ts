import { createContext } from 'react'

/** success: việc tích cực (đã lưu, đã gửi mã...), warning: cần chú ý (bị vượt giá...), error: thất bại, info: tin trung tính */
export type ToastType = 'success' | 'warning' | 'error' | 'info'

export interface ToastOptions {
  type?: ToastType
  title?: string
  message?: string
  /** Icon Material Symbols thay cho icon mặc định của loại (vd. "mail", "local_shipping"); tên phải có trong index.html */
  icon?: string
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
