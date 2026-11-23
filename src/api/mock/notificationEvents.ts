// Thay socket /notification khi chạy mock: notification.mock.ts phát sự kiện (notification:new,
// notification:unread-count) cho đúng người nhận, NotificationProvider nghe ở đây. Cùng tên sự kiện, cùng payload như BE.
type Listener = (userId: string, event: string, payload: unknown) => void

const listeners = new Set<Listener>()

export const mockNotificationEvents = {
  emit(userId: string, event: string, payload: unknown) {
    listeners.forEach((fn) => fn(userId, event, payload))
  },
  subscribe(fn: Listener) {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  },
}

/** Thông báo mock gửi từ module khác (vd admin duyệt đăng ký Flash Deal → báo seller), như BE notify(userId, ...) */
export interface MockNotificationInput {
  type: string
  title: string
  content: string
  actionUrl: string | null
  metadata?: Record<string, unknown> | null
}

let deliver: ((userId: string, input: MockNotificationInput) => void) | null = null

export const mockNotificationInbox = {
  /** notification.mock.ts đăng ký nơi lưu thông báo */
  register(fn: (userId: string, input: MockNotificationInput) => void) {
    deliver = fn
  },
  send(userId: string, input: MockNotificationInput) {
    deliver?.(userId, input)
  },
}
