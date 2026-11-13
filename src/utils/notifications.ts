import { ROUTES } from '@/constants/routes'

/**
 * Đổi `actionUrl` BE gửi sang đường dẫn FE. BE dùng /orders/<id>, /seller/orders/<id>, /auctions/<id>,
 * /seller/dashboard (NotificationDispatch ở commerce / auction / admin-shop). Link lạ thì trả null: chỉ đánh dấu đã đọc.
 */
export function toAppPath(actionUrl: string | null | undefined): string | null {
  if (!actionUrl || !actionUrl.startsWith('/')) return null
  const path = actionUrl.split(/[?#]/)[0]
  const id = (pattern: RegExp) => pattern.exec(path)?.[1]

  const sellerOrder = id(/^\/seller\/orders\/([^/]+)\/?$/)
  if (sellerOrder) return ROUTES.sellerOrder(sellerOrder)
  const order = id(/^\/orders\/([^/]+)\/?$/)
  if (order) return ROUTES.account.order(order)
  const auction = id(/^\/auctions\/([^/]+)\/?$/)
  if (auction) return ROUTES.auction(auction)
  if (path === '/seller/dashboard') return ROUTES.seller
  // Đã là route FE (BE gửi đúng route FE)
  if (/^\/(account|seller|support|admin|product|shop)(\/|$)/.test(path)) return actionUrl
  return null
}

/** "Just now", "5 min ago", "3 h ago", "Yesterday", "4 days ago", rồi ngày tháng */
export function timeAgo(iso: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000))
  if (seconds < 60) return 'Just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
