import { ROUTES } from '@/constants/routes'
import i18n from '@/i18n'
import { currentIntlLocale } from '@/utils/format'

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

/** "Just now", "5 min ago", "3 h ago", "Yesterday", "4 days ago", rồi ngày tháng (theo ngôn ngữ giao diện) */
export function timeAgo(iso: string, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000))
  const t = (key: 'justNow' | 'yesterday') => i18n.t(`time.${key}`)
  if (seconds < 60) return t('justNow')
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return i18n.t('time.minutesAgo', { count: minutes })
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return i18n.t('time.hoursAgo', { count: hours })
  const days = Math.floor(hours / 24)
  if (days === 1) return t('yesterday')
  if (days < 7) return i18n.t('time.daysAgo', { count: days })
  return new Date(iso).toLocaleDateString(currentIntlLocale() === 'vi-VN' ? 'vi-VN' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
