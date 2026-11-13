import { io, type Socket } from 'socket.io-client'
import { tokenStore } from './client/tokenStore'

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000'

/**
 * Singleton Socket.IO instance kết nối tới namespace /auction theo đặc tả API doc §7.1.
 * autoConnect: false để tiết kiệm tài nguyên, chỉ kết nối khi hook useAuctionRoom được gọi.
 */
export const auctionSocket: Socket = io(`${SOCKET_URL}/auction`, {
  autoConnect: false,
  path: '/socket.io',
  transports: ['websocket', 'polling'],
  withCredentials: true,
  reconnectionAttempts: 3,
  timeout: 5000,
  auth: (cb) => {
    const token = tokenStore.get()
    cb({ token: token ? `Bearer ${token}` : undefined })
  },
})

/**
 * Socket chat 1-1, namespace /chat (BE main f31bfaf, ChatGateway). Chỉ ChatProvider mở / đóng kết nối.
 * ChatGateway xác thực auth.token là access token TRẦN (không kèm "Bearer "); token sai thì BE ngắt kết nối.
 * Mỗi lần kết nối lại lấy token mới nhất.
 */
export const chatSocket: Socket = io(`${SOCKET_URL}/chat`, {
  autoConnect: false,
  path: '/socket.io',
  transports: ['websocket', 'polling'],
  withCredentials: true,
  auth: (cb) => cb({ token: tokenStore.get() ?? undefined }),
})

/**
 * Socket thông báo, namespace /notification (BE d1223fe, NotificationGateway). Chỉ NotificationProvider mở / đóng.
 * BE nhận token có hoặc không "Bearer ", thiếu / sai thì ngắt. Sự kiện: notification:new, notification:unread-count
 * (BE gửi unread-count ngay khi kết nối xong). Mỗi lần kết nối lại lấy token mới nhất.
 */
export const notificationSocket: Socket = io(`${SOCKET_URL}/notification`, {
  autoConnect: false,
  path: '/socket.io',
  transports: ['websocket', 'polling'],
  withCredentials: true,
  auth: (cb) => cb({ token: tokenStore.get() ?? undefined }),
})
