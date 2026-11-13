import { createContext } from 'react'
import type { NotificationItem } from '@/types'

export interface NotificationContextValue {
  /** Đã đăng nhập: có thông báo (mọi vai trò, kể cả Staff / Admin) */
  enabled: boolean
  /** 10 thông báo mới nhất (chuông trên Header) */
  recent: NotificationItem[]
  unreadCount: number
  /** Đang tải lần đầu sau khi đăng nhập */
  loading: boolean
  /** Lần tải gần nhất lỗi (đã ghi console) */
  loadError: boolean
  refresh: () => void
  /** Đánh dấu đã đọc (cập nhật ngay, lỗi thì trả lại). Trả về false khi lỗi */
  markAsRead: (item: NotificationItem) => Promise<boolean>
  markAllAsRead: () => Promise<boolean>
  /** Nghe thông báo mới (socket notification:new) để trang danh sách tự thêm vào đầu. Trả hàm huỷ đăng ký */
  subscribeNew: (handler: (item: NotificationItem) => void) => () => void
}

export const NotificationContext = createContext<NotificationContextValue | null>(null)
