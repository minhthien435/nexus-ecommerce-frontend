import type { NotificationType } from '@/types'

export type NotificationGroup = 'orders' | 'auctions' | 'account'

/** Nhãn (trang cài đặt), icon Material Symbols và nhóm của từng loại thông báo BE gửi */
export const NOTIFICATION_TYPE_INFO: Record<NotificationType, { label: string; icon: string; group: NotificationGroup }> = {
  AUCTION_OUTBID: { label: 'Someone outbids you', icon: 'gavel', group: 'auctions' },
  AUCTION_SNIPED: { label: 'Auction extended at the last minute', icon: 'timer', group: 'auctions' },
  AUCTION_WON: { label: 'You win an auction', icon: 'emoji_events', group: 'auctions' },
  AUCTION_LOST: { label: 'An auction you joined ends', icon: 'gavel', group: 'auctions' },
  AUCTION_PAYMENT_REMINDER: { label: 'Payment reminder for a won auction', icon: 'schedule', group: 'auctions' },
  AUCTION_PAYMENT_EXPIRED: { label: 'Payment window for a won auction expires', icon: 'event_busy', group: 'auctions' },
  ORDER_CREATED: { label: 'Order placed', icon: 'receipt_long', group: 'orders' },
  ORDER_PAID: { label: 'Order paid', icon: 'payments', group: 'orders' },
  ORDER_SHIPPED: { label: 'Order shipped', icon: 'local_shipping', group: 'orders' },
  ORDER_DELIVERED: { label: 'Order delivered', icon: 'inventory_2', group: 'orders' },
  ORDER_CANCELLED: { label: 'Order cancelled', icon: 'cancel', group: 'orders' },
  DISPUTE_OPENED: { label: 'A dispute is opened', icon: 'support_agent', group: 'orders' },
  DISPUTE_RESOLVED: { label: 'A dispute is resolved', icon: 'support_agent', group: 'orders' },
  REFUND_COMPLETED: { label: 'Refund completed', icon: 'payments', group: 'orders' },
  SHOP_APPROVED: { label: 'Shop approved', icon: 'storefront', group: 'account' },
  SHOP_REJECTED: { label: 'Shop rejected', icon: 'storefront', group: 'account' },
  SHOP_SUSPENDED: { label: 'Shop suspended', icon: 'storefront', group: 'account' },
  PENALTY_APPLIED: { label: 'Account penalty', icon: 'warning', group: 'account' },
  SYSTEM_ANNOUNCEMENT: { label: 'Announcements from Nexus', icon: 'campaign', group: 'account' },
}

/** BE luôn bật 2 loại này (MANDATORY_NOTIFICATION_TYPES): công tắc khoá ở trang cài đặt */
export const MANDATORY_NOTIFICATION_TYPES: readonly NotificationType[] = ['PENALTY_APPLIED', 'ORDER_CANCELLED']

export const NOTIFICATION_GROUP_LABEL: Record<NotificationGroup, string> = {
  orders: 'Orders',
  auctions: 'Auctions',
  account: 'Account',
}

/** Loại BE chưa khai báo (bản BE mới hơn FE): icon chung */
export const notificationInfo = (type: string) =>
  NOTIFICATION_TYPE_INFO[type as NotificationType] ?? { label: type, icon: 'notifications', group: 'account' as const }
