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
