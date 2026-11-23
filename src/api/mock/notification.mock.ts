// Thông báo, bản mock (cùng dạng notification.api.ts). Mỗi người dùng có vài thông báo mẫu theo vai trò, giữ trong
// bộ nhớ trang. Lần đầu tải danh sách thì khoảng 20 giây sau có 1 thông báo mới qua mockNotificationEvents
// (giả lập socket notification:new) để thử badge, toast và danh sách tự cập nhật.
import type { NotificationItem, NotificationPage, NotificationPreference, NotificationQuery, NotificationType } from '@/types'
import { ApiError } from '../client/errors'
import { mockNotificationEvents, mockNotificationInbox, type MockNotificationInput } from './notificationEvents'
import { paginate } from './query'
import { currentUser } from './session'
import { mockDelay } from './store'

const MANDATORY: NotificationType[] = ['PENALTY_APPLIED', 'ORDER_CANCELLED']
const ALL_TYPES: NotificationType[] = [
  'AUCTION_OUTBID',
  'AUCTION_SNIPED',
  'AUCTION_WON',
  'AUCTION_LOST',
  'AUCTION_PAYMENT_REMINDER',
  'AUCTION_PAYMENT_EXPIRED',
  'ORDER_CREATED',
  'ORDER_PAID',
  'ORDER_SHIPPED',
  'ORDER_DELIVERED',
  'ORDER_CANCELLED',
  'DISPUTE_OPENED',
  'DISPUTE_RESOLVED',
  'REFUND_COMPLETED',
  'SHOP_APPROVED',
  'SHOP_REJECTED',
  'SHOP_SUSPENDED',
  'PENALTY_APPLIED',
  'SYSTEM_ANNOUNCEMENT',
  'FLASH_DEAL_INVITATION',
  'FLASH_DEAL_REGISTRATION_APPROVED',
  'FLASH_DEAL_REGISTRATION_REJECTED',
  'FLASH_DEAL_REGISTRATION_EXPIRED',
  'FLASH_DEAL_CAMPAIGN_CANCELLED',
]

type Seed = Omit<NotificationItem, 'id' | 'createdAt' | 'metadata'> & { minutesAgo: number }

// Thông báo đấu giá theo đúng link BE gửi (BE-NOTI-01/02): thắng / nhắc / quá hạn mở trang đơn, còn lại mở phiên
const BUYER_SEED: Seed[] = [
  { type: 'AUCTION_OUTBID', title: 'You have been outbid', content: 'Someone placed a higher bid on Rolex Submariner Date 126610LN.', actionUrl: '/auctions/auc-001', isRead: false, minutesAgo: 4 },
  { type: 'AUCTION_SNIPED', title: 'Auction extended', content: 'A last-minute bid added 60 seconds to Leica M6 Classic 35mm.', actionUrl: '/auctions/auc-002', isRead: false, minutesAgo: 9 },
  { type: 'AUCTION_WON', title: 'You won the auction', content: 'You won Omega Speedmaster Moonwatch. Pay within 24 hours to confirm your order.', actionUrl: '/orders/ord-1', isRead: false, minutesAgo: 40 },
  { type: 'AUCTION_PAYMENT_REMINDER', title: 'Payment due soon', content: 'Your winning bid on Omega Speedmaster Moonwatch must be paid within 4 hours.', actionUrl: '/orders/ord-1', isRead: true, minutesAgo: 60 * 3 },
  { type: 'AUCTION_LOST', title: 'Auction ended', content: 'Another bidder won Hasselblad 500C/M. Thanks for taking part.', actionUrl: '/auctions/auc-003', isRead: true, minutesAgo: 60 * 8 },
  { type: 'AUCTION_PAYMENT_EXPIRED', title: 'Payment window expired', content: 'The order for Seiko Presage SPB167 was cancelled and 30 reputation points were deducted.', actionUrl: '/orders/ord-5', isRead: true, minutesAgo: 60 * 30 },
  { type: 'ORDER_SHIPPED', title: 'Your order is on the way', content: 'Order ORD-482102-PLRV has been handed to GHN.', actionUrl: '/orders/ord-2', isRead: false, minutesAgo: 95 },
  { type: 'ORDER_PAID', title: 'Payment received', content: 'We received your payment for order ORD-482103-HDUE.', actionUrl: '/orders/ord-3', isRead: true, minutesAgo: 60 * 5 },
  { type: 'REFUND_COMPLETED', title: 'Refund completed', content: 'Your refund for order ORD-482109-NXEL has been transferred.', actionUrl: '/orders/ord-9', isRead: true, minutesAgo: 60 * 26 },
  { type: 'DISPUTE_RESOLVED', title: 'Your dispute has been resolved', content: 'Nexus Support approved a refund for order ORD-482108-TJGY.', actionUrl: '/orders/ord-8', isRead: true, minutesAgo: 60 * 50 },
  { type: 'SYSTEM_ANNOUNCEMENT', title: 'Welcome to Nexus', content: 'Bid on live auctions and shop from verified sellers.', actionUrl: null, isRead: true, minutesAgo: 60 * 24 * 6 },
]

const SELLER_SEED: Seed[] = [
  { type: 'ORDER_PAID', title: 'New paid order', content: 'Order ORD-482103-HDUE is paid and ready to prepare.', actionUrl: '/seller/orders/ord-3', isRead: false, minutesAgo: 12 },
  { type: 'DISPUTE_OPENED', title: 'A buyer opened a dispute', content: 'The buyer of order ORD-482104-WSCN reported a problem with the item.', actionUrl: '/seller/orders/ord-4', isRead: false, minutesAgo: 70 },
  { type: 'SHOP_APPROVED', title: 'Your shop is active', content: 'Your shop passed review and can now sell on Nexus.', actionUrl: '/seller/dashboard', isRead: true, minutesAgo: 60 * 24 * 3 },
]

const STAFF_SEED: Seed[] = [
  { type: 'SYSTEM_ANNOUNCEMENT', title: 'Support desk is live', content: 'Refunds and disputes are now handled in the Support desk.', actionUrl: null, isRead: false, minutesAgo: 30 },
]

const LIVE_SAMPLES: Seed[] = [
  { type: 'AUCTION_OUTBID', title: 'You have been outbid', content: 'A new bid just topped yours on Leica M6 Classic 35mm.', actionUrl: '/auctions/auc-002', isRead: false, minutesAgo: 0 },
  { type: 'ORDER_PAID', title: 'New paid order', content: 'A buyer just paid for order ORD-482101-MBXA.', actionUrl: '/seller/orders/ord-1', isRead: false, minutesAgo: 0 },
]

const store = new Map<string, NotificationItem[]>()
// Thông báo gửi tới người chưa mở danh sách lần nào: giữ lại, lần đầu mở thì gộp vào
const pending = new Map<string, NotificationItem[]>()
const preferences = new Map<string, Map<string, boolean>>()
const liveScheduled = new Set<string>()
const LIVE_DELAY_MS = 20_000

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString()
const toItem = (seed: Seed): NotificationItem => {
  const { minutesAgo: m, ...rest } = seed
  return { ...rest, id: crypto.randomUUID(), metadata: null, createdAt: minutesAgo(m) }
}

async function me() {
  const user = await currentUser()
  const roles = (user as { roles?: string[] }).roles ?? []
  if (!store.has(user.id)) {
    const seeds = [
      ...(roles.includes('BUYER') ? BUYER_SEED : []),
      ...(roles.includes('SELLER') ? SELLER_SEED : []),
      ...(roles.includes('STAFF') || roles.includes('ADMIN') ? STAFF_SEED : []),
    ]
    const queued = pending.get(user.id) ?? []
    pending.delete(user.id)
    store.set(user.id, [...queued, ...seeds.map(toItem)].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)))
  }
  return { id: user.id, roles, items: store.get(user.id)! }
}

const unreadOf = (items: NotificationItem[]) => items.filter((n) => !n.isRead).length

function scheduleLiveSample(userId: string, roles: string[]) {
  if (liveScheduled.has(userId)) return
  liveScheduled.add(userId)
  const sample = roles.includes('SELLER') ? LIVE_SAMPLES[1] : roles.includes('BUYER') ? LIVE_SAMPLES[0] : null
  if (!sample) return
  setTimeout(() => {
    const items = store.get(userId)
    if (!items) return
    const item = toItem(sample)
    items.unshift(item)
    mockNotificationEvents.emit(userId, 'notification:new', item)
    mockNotificationEvents.emit(userId, 'notification:unread-count', { unreadCount: unreadOf(items) })
  }, LIVE_DELAY_MS)
}

mockNotificationInbox.register((userId, input: MockNotificationInput) => {
  const item: NotificationItem = {
    id: crypto.randomUUID(),
    type: input.type as NotificationType,
    title: input.title,
    content: input.content,
    actionUrl: input.actionUrl,
    isRead: false,
    metadata: input.metadata ?? null,
    createdAt: new Date().toISOString(),
  }
  const items = store.get(userId)
  if (!items) {
    pending.set(userId, [item, ...(pending.get(userId) ?? [])])
    return
  }
  items.unshift(item)
  mockNotificationEvents.emit(userId, 'notification:new', item)
  mockNotificationEvents.emit(userId, 'notification:unread-count', { unreadCount: unreadOf(items) })
})

export async function listNotifications({ page = 1, limit = 20, unreadOnly, type }: NotificationQuery = {}): Promise<NotificationPage> {
  await mockDelay()
  const user = await me()
  scheduleLiveSample(user.id, user.roles)
  const filtered = user.items.filter((n) => (!unreadOnly || !n.isRead) && (!type || n.type === type))
  const size = Math.min(limit, 50)
  const { items } = paginate(filtered, { page, limit: size })
  return {
    items: items.map((n) => ({ ...n })),
    // Như BE: totalPages = ceil(totalItems / limit), danh sách trống thì 0
    meta: { page, limit: size, totalItems: filtered.length, totalPages: Math.ceil(filtered.length / size), unreadCount: unreadOf(user.items) },
  }
}

export async function getUnreadNotificationCount(): Promise<number> {
  await mockDelay()
  return unreadOf((await me()).items)
}

export async function markNotificationRead(id: string): Promise<{ notification: NotificationItem; unreadCount: number }> {
  await mockDelay()
  const user = await me()
  const item = user.items.find((n) => n.id === id)
  if (!item) throw new ApiError({ statusCode: 404, errorCode: 'NOTIFICATION_NOT_FOUND', message: 'Notification not found' })
  item.isRead = true
  const unreadCount = unreadOf(user.items)
  mockNotificationEvents.emit(user.id, 'notification:unread-count', { unreadCount })
  return { notification: { ...item }, unreadCount }
}

export async function markAllNotificationsRead(): Promise<number> {
  await mockDelay()
  const user = await me()
  user.items.forEach((n) => (n.isRead = true))
  mockNotificationEvents.emit(user.id, 'notification:unread-count', { unreadCount: 0 })
  return 0
}

// Như BE: chỉ BUYER / SELLER có quyền NOTIFICATION.MANAGE_PREFERENCE
async function preferenceOwner() {
  const user = await me()
  if (!user.roles.includes('BUYER') && !user.roles.includes('SELLER'))
    throw new ApiError({ statusCode: 403, errorCode: 'FORBIDDEN', message: 'Forbidden' })
  if (!preferences.has(user.id)) preferences.set(user.id, new Map())
  return preferences.get(user.id)!
}

export async function getNotificationPreferences(): Promise<NotificationPreference[]> {
  await mockDelay()
  const saved = await preferenceOwner()
  return ALL_TYPES.flatMap((notificationType) =>
    (['PUSH', 'EMAIL'] as const).map((channel) => ({
      notificationType,
      channel,
      isEnabled: MANDATORY.includes(notificationType) || (saved.get(`${notificationType}:${channel}`) ?? true),
    })),
  )
}

export async function updateNotificationPreference(body: NotificationPreference): Promise<NotificationPreference> {
  await mockDelay()
  const saved = await preferenceOwner()
  const isEnabled = MANDATORY.includes(body.notificationType) ? true : body.isEnabled
  saved.set(`${body.notificationType}:${body.channel}`, isEnabled)
  return { ...body, isEnabled }
}
