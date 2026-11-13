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
