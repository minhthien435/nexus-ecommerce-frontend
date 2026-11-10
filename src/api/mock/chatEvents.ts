// Thay socket /chat khi chạy mock: chat.mock.ts phát sự kiện (message:new, message:read, typing:start/stop) cho
// đúng người nhận, ChatProvider nghe ở đây thay vì nghe socket. Cùng tên sự kiện, cùng payload như BE.
type Listener = (userId: string, event: string, payload: unknown) => void

const listeners = new Set<Listener>()

export const mockChatEvents = {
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
