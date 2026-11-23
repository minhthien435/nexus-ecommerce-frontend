import type { ToastType } from '@/contexts/ToastContext'
import type { NotificationType } from '@/types'

export type NotificationGroup = 'orders' | 'auctions' | 'selling' | 'account'

/** Nhãn (trang cài đặt), icon Material Symbols, nhóm và màu toast (tone) của từng loại thông báo BE gửi.
 *  tone: success = tin vui (thắng, đã thanh toán, đã hoàn tiền...), warning = cần chú ý, error = tin xấu,
 *  info = tin thường, neutral = đã kết thúc, không cần làm gì (thua phiên đấu giá) */
export const NOTIFICATION_TYPE_INFO: Record<
  NotificationType,
  { label: string; icon: string; group: NotificationGroup; tone: ToastType }
> = {
  AUCTION_OUTBID: { label: 'Someone outbids you', icon: 'gavel', group: 'auctions', tone: 'warning' },
  AUCTION_SNIPED: { label: 'Auction extended at the last minute', icon: 'timer', group: 'auctions', tone: 'warning' },
  AUCTION_WON: { label: 'You win an auction', icon: 'emoji_events', group: 'auctions', tone: 'success' },
  AUCTION_LOST: { label: 'An auction you joined ends', icon: 'gavel', group: 'auctions', tone: 'neutral' },
  AUCTION_PAYMENT_REMINDER: { label: 'Payment reminder for a won auction', icon: 'schedule', group: 'auctions', tone: 'warning' },
  AUCTION_PAYMENT_EXPIRED: { label: 'Payment window for a won auction expires', icon: 'event_busy', group: 'auctions', tone: 'error' },
  ORDER_CREATED: { label: 'Order placed', icon: 'receipt_long', group: 'orders', tone: 'success' },
  ORDER_PAID: { label: 'Order paid', icon: 'payments', group: 'orders', tone: 'success' },
  ORDER_SHIPPED: { label: 'Order shipped', icon: 'local_shipping', group: 'orders', tone: 'info' },
  ORDER_DELIVERED: { label: 'Order delivered', icon: 'inventory_2', group: 'orders', tone: 'success' },
  ORDER_CANCELLED: { label: 'Order cancelled', icon: 'cancel', group: 'orders', tone: 'error' },
  DISPUTE_OPENED: { label: 'A dispute is opened', icon: 'support_agent', group: 'orders', tone: 'warning' },
  DISPUTE_RESOLVED: { label: 'A dispute is resolved', icon: 'support_agent', group: 'orders', tone: 'info' },
  REFUND_COMPLETED: { label: 'Refund completed', icon: 'payments', group: 'orders', tone: 'success' },
  SHOP_APPROVED: { label: 'Shop approved', icon: 'storefront', group: 'account', tone: 'success' },
  SHOP_REJECTED: { label: 'Shop rejected', icon: 'storefront', group: 'account', tone: 'error' },
  SHOP_SUSPENDED: { label: 'Shop suspended', icon: 'storefront', group: 'account', tone: 'error' },
  PENALTY_APPLIED: { label: 'Account penalty', icon: 'warning', group: 'account', tone: 'error' },
  SYSTEM_ANNOUNCEMENT: { label: 'Announcements from Nexus', icon: 'campaign', group: 'account', tone: 'info' },
  // Seller: đăng ký SKU vào Flash Deal (kế hoạch 23/11)
  FLASH_DEAL_INVITATION: { label: 'A flash sale opens for registration', icon: 'bolt', group: 'selling', tone: 'info' },
  FLASH_DEAL_REGISTRATION_APPROVED: { label: 'Flash deal registration approved', icon: 'check_circle', group: 'selling', tone: 'success' },
  FLASH_DEAL_REGISTRATION_REJECTED: { label: 'Flash deal registration declined', icon: 'cancel', group: 'selling', tone: 'warning' },
  FLASH_DEAL_REGISTRATION_EXPIRED: { label: 'Flash deal registration expired', icon: 'event_busy', group: 'selling', tone: 'neutral' },
  FLASH_DEAL_CAMPAIGN_CANCELLED: { label: 'A flash sale you joined is cancelled', icon: 'event_busy', group: 'selling', tone: 'error' },
}

/** BE luôn bật 2 loại này (MANDATORY_NOTIFICATION_TYPES): công tắc khoá ở trang cài đặt */
export const MANDATORY_NOTIFICATION_TYPES: readonly NotificationType[] = ['PENALTY_APPLIED', 'ORDER_CANCELLED']

export const NOTIFICATION_GROUP_LABEL: Record<NotificationGroup, string> = {
  orders: 'Orders',
  auctions: 'Auctions',
  selling: 'Selling',
  account: 'Account',
}

/** Loại BE chưa khai báo (bản BE mới hơn FE): icon chung */
export const notificationInfo = (type: string) =>
  NOTIFICATION_TYPE_INFO[type as NotificationType] ?? { label: type, icon: 'notifications', group: 'account' as const, tone: 'info' as const }
