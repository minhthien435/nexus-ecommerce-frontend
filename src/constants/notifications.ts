import type { ToastType } from '@/contexts/ToastContext'
import i18n from '@/i18n'
import type { NotificationType } from '@/types'

export type NotificationGroup = 'orders' | 'auctions' | 'selling' | 'account'

/** Icon Material Symbols, nhóm và màu toast (tone) của từng loại thông báo BE gửi.
 *  tone: success = tin vui (thắng, đã thanh toán, đã hoàn tiền...), warning = cần chú ý, error = tin xấu,
 *  info = tin thường, neutral = đã kết thúc, không cần làm gì (thua phiên đấu giá) */
export const NOTIFICATION_TYPE_INFO: Record<
  NotificationType,
  { icon: string; group: NotificationGroup; tone: ToastType }
> = {
  AUCTION_OUTBID: { icon: 'gavel', group: 'auctions', tone: 'warning' },
  AUCTION_SNIPED: { icon: 'timer', group: 'auctions', tone: 'warning' },
  AUCTION_WON: { icon: 'emoji_events', group: 'auctions', tone: 'success' },
  AUCTION_LOST: { icon: 'gavel', group: 'auctions', tone: 'neutral' },
  AUCTION_PAYMENT_REMINDER: { icon: 'schedule', group: 'auctions', tone: 'warning' },
  AUCTION_PAYMENT_EXPIRED: { icon: 'event_busy', group: 'auctions', tone: 'error' },
  ORDER_CREATED: { icon: 'receipt_long', group: 'orders', tone: 'success' },
  ORDER_PAID: { icon: 'payments', group: 'orders', tone: 'success' },
  ORDER_SHIPPED: { icon: 'local_shipping', group: 'orders', tone: 'info' },
  ORDER_DELIVERED: { icon: 'inventory_2', group: 'orders', tone: 'success' },
  ORDER_CANCELLED: { icon: 'cancel', group: 'orders', tone: 'error' },
  DISPUTE_OPENED: { icon: 'support_agent', group: 'orders', tone: 'warning' },
  DISPUTE_RESOLVED: { icon: 'support_agent', group: 'orders', tone: 'info' },
  REFUND_COMPLETED: { icon: 'payments', group: 'orders', tone: 'success' },
  SHOP_APPROVED: { icon: 'storefront', group: 'account', tone: 'success' },
  SHOP_REJECTED: { icon: 'storefront', group: 'account', tone: 'error' },
  SHOP_SUSPENDED: { icon: 'storefront', group: 'account', tone: 'error' },
  PENALTY_APPLIED: { icon: 'warning', group: 'account', tone: 'error' },
  SYSTEM_ANNOUNCEMENT: { icon: 'campaign', group: 'account', tone: 'info' },
  // Seller: đăng ký SKU vào Flash Deal (kế hoạch 23/11)
  FLASH_DEAL_INVITATION: { icon: 'bolt', group: 'selling', tone: 'info' },
  FLASH_DEAL_REGISTRATION_APPROVED: { icon: 'check_circle', group: 'selling', tone: 'success' },
  FLASH_DEAL_REGISTRATION_REJECTED: { icon: 'cancel', group: 'selling', tone: 'warning' },
  FLASH_DEAL_REGISTRATION_EXPIRED: { icon: 'event_busy', group: 'selling', tone: 'neutral' },
  FLASH_DEAL_CAMPAIGN_CANCELLED: { icon: 'event_busy', group: 'selling', tone: 'error' },
}

/** BE luôn bật 2 loại này (MANDATORY_NOTIFICATION_TYPES): công tắc khoá ở trang cài đặt */
export const MANDATORY_NOTIFICATION_TYPES: readonly NotificationType[] = ['PENALTY_APPLIED', 'ORDER_CANCELLED']

const isKnownType = (type: string): type is NotificationType => Object.hasOwn(NOTIFICATION_TYPE_INFO, type)

/** Tên loại thông báo theo ngôn ngữ giao diện (account.json: notifications.types); loại lạ thì hiện nguyên mã */
export const notificationTypeLabel = (type: string) =>
  isKnownType(type) ? i18n.t(`notifications.types.${type}`, { ns: 'account' }) : type

/** Loại BE chưa khai báo (bản BE mới hơn FE): icon chung */
export const notificationInfo = (type: string) => ({
  ...(isKnownType(type) ? NOTIFICATION_TYPE_INFO[type] : { icon: 'notifications', group: 'account' as const, tone: 'info' as const }),
  label: notificationTypeLabel(type),
})
