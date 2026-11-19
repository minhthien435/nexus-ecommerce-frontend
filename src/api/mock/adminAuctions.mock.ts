// Admin Auction Monitor (FE-ADM-01), bản mock: cùng dạng GET /admin/auctions và /admin/auctions/:idOrCode của BE.
// Dữ liệu mock không có giá sàn / gia hạn / chốt phiên: tính cố định theo thứ tự phiên để lần nào mở cũng giống nhau.
// Phiên đã kết thúc có người thắng (usr-001) đang chờ thanh toán; vài phiên đang diễn ra bị gia hạn nhiều lần để thử cờ cảnh báo.
import type {
  AdminAuctionBid,
  AdminAuctionExtension,
  AdminAuctionListItem,
  AdminAuctionPage,
  AdminAuctionQuery,
  AdminAuctionSettlement,
  AdminAuctionStatusHistoryItem,
  AdminAuctionSummary,
} from '@/types'
import type { AdminAuctionDetail } from '../admin.api'
import { ApiError } from '../client/errors'
import { getAuction, listAuctions } from './auction.mock'
import { normalizeText } from './catalogData'
import { currentUser } from './session'
import { mockDelay, resource } from './store'

const users = resource('users')
const MOCK_MAX_EXTENSIONS = 10
const LIVE_EXTENSIONS = [0, 1, 3, 0, 2, 0, 4, 1]

// Như BE: chỉ ADMIN có quyền AUCTION.ADMIN_LIST
async function requireAdmin() {
  const me = await currentUser()
  if (!me.roles.includes('ADMIN')) throw new ApiError({ statusCode: 403, errorCode: 'FORBIDDEN', message: 'Forbidden' })
}

async function monitorItems(): Promise<AdminAuctionListItem[]> {
  const { items } = await listAuctions({ status: 'ALL', limit: 1000 })
  const people = await users.all()
  const winner = people.find((u) => u.id === 'usr-001') ?? people[0]
  return [...items]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((auction, index) => {
      const reservePrice = Math.round((auction.startPrice * 1.3) / 10_000) * 10_000
      const extensionCount =
        auction.status === 'LIVE' ? LIVE_EXTENSIONS[index % LIVE_EXTENSIONS.length] : auction.status === 'ENDED' ? 3 : 0
      const settled = auction.status === 'ENDED' && auction.bidCount > 0
      const flags: string[] = extensionCount >= 3 ? ['FREQUENT_EXTENSIONS'] : []
      return {
        ...auction,
        reservePrice,
        reserveMet: auction.bidCount > 0 && auction.currentPrice >= reservePrice,
        extensionCount,
        maxExtensions: MOCK_MAX_EXTENSIONS,
        settlementStatus: settled ? 'PENDING_PAYMENT' : null,
        winnerId: settled ? winner.id : null,
        winnerEmail: settled ? winner.email : null,
        winnerFullName: settled ? winner.fullName : null,
        orderId: settled ? 'ord-1' : null,
        paymentDeadlineAt: settled ? new Date(Date.now() + 20 * 3_600_000).toISOString() : null,
        finalPrice: settled ? auction.currentPrice : null,
        suspiciousFlags: flags,
      }
    })
}

function summarize(items: AdminAuctionListItem[]): AdminAuctionSummary {
  const count = (test: (a: AdminAuctionListItem) => boolean) => items.filter(test).length
  return {
    liveCount: count((a) => a.status === 'LIVE'),
    upcomingCount: count((a) => a.status === 'SCHEDULED'),
    settledCount: count((a) => a.status === 'SETTLED'),
    paymentTimeoutCount: count((a) => a.settlementStatus === 'PAYMENT_TIMEOUT'),
    endedCount: count((a) => a.status === 'ENDED'),
    failedCount: count((a) => a.status === 'FAILED'),
    cancelledCount: count((a) => a.status === 'CANCELLED'),
    totalCount: items.length,
  }
}

const byEnd = (a: AdminAuctionListItem, b: AdminAuctionListItem) => Date.parse(a.endTime) - Date.parse(b.endTime)
const SORTS: Record<string, (a: AdminAuctionListItem, b: AdminAuctionListItem) => number> = {
  ending_soon: byEnd,
  newest: (a, b) => b.id.localeCompare(a.id),
  price_asc: (a, b) => a.currentPrice - b.currentPrice,
  price_desc: (a, b) => b.currentPrice - a.currentPrice,
  popular: (a, b) => b.bidCount - a.bidCount || byEnd(a, b),
  extensions_desc: (a, b) => b.extensionCount - a.extensionCount || byEnd(a, b),
}

export async function listMonitorAuctions({
  page = 1,
  limit = 20,
  status,
  sellerId,
  search,
  sort,
}: AdminAuctionQuery = {}): Promise<AdminAuctionPage> {
  await mockDelay()
  await requireAdmin()
  const all = await monitorItems()
  const keyword = normalizeText(search?.trim() ?? '')
  const norm = status?.toUpperCase()
  const filtered = all.filter((a) => {
    if (sellerId && a.seller.id !== sellerId) return false
    if (keyword && !normalizeText(`${a.code ?? ''} ${a.id} ${a.product.name}`).includes(keyword)) return false
    if (!norm || norm === 'ALL') return true
    if (norm === 'UPCOMING' || norm === 'SCHEDULED') return a.status === 'SCHEDULED'
    if (norm === 'PAYMENT_TIMEOUT') return a.settlementStatus === 'PAYMENT_TIMEOUT'
    return a.status === norm
  })
  const sorted = [...filtered].sort(SORTS[sort ?? 'ending_soon'] ?? byEnd)
  const size = Math.min(100, Math.max(1, limit))
  const safePage = Math.max(1, page)
  const start = (safePage - 1) * size
  return {
    items: sorted.slice(start, start + size),
    summary: summarize(all),
    page: safePage,
    limit: size,
    total: filtered.length,
    // Như BE: danh sách trống vẫn là 1 trang
    totalPages: Math.ceil(filtered.length / size) || 1,
  }
}

export async function getMonitorAuction(idOrCode: string): Promise<AdminAuctionDetail> {
  await mockDelay()
  await requireAdmin()
  const item = (await monitorItems()).find((a) => a.id === idOrCode || a.code === idOrCode)
  if (!item) throw new ApiError({ statusCode: 404, errorCode: 'AUCTION_NOT_FOUND', message: 'Auction not found' })
  const detail = await getAuction(item.id)
  const people = (await users.all()).filter((u) => u.roles.includes('BUYER'))

  const bids: AdminAuctionBid[] = (detail.recentBids ?? []).map((bid, index) => {
    const bidder = people.length ? people[index % people.length] : undefined
    return {
      id: bid.id ?? `bid-${item.id}-${index}`,
      bidderId: bidder?.id ?? `usr-${index}`,
      bidderEmail: bidder?.email ?? null,
      bidderFullName: bidder?.fullName ?? null,
      amount: bid.amount,
      status: index === 0 ? 'WINNING' : 'OUTBID',
      bidTime: bid.bidTime,
    }
  })

  const startedAt = item.startTime ?? new Date(Date.now() - 86_400_000).toISOString()
  const history = (
    toStatus: string,
    fromStatus: string | null,
    actorType: string,
    reason: string,
    createdAt: string,
    actorId: string | null = null,
  ): AdminAuctionStatusHistoryItem => ({ id: `sh-${item.id}-${toStatus}`, fromStatus, toStatus, actorId, actorType, reason, createdAt })
  const statusHistory = [history('SCHEDULED', null, 'SELLER', 'Auction created', new Date(Date.parse(startedAt) - 3_600_000).toISOString(), item.seller.id)]
  if (item.status !== 'SCHEDULED') statusHistory.push(history('ACTIVE', 'SCHEDULED', 'SYSTEM', 'Scheduled auction activated', startedAt))
  if (item.status === 'ENDED') statusHistory.push(history('ENDED', 'ACTIVE', 'SYSTEM', 'Auction reached its end time', item.endTime))
  if (item.status === 'CANCELLED') statusHistory.push(history('CANCELLED', 'ACTIVE', 'ADMIN', 'Cancelled by admin', new Date().toISOString(), 'usr-003'))

  const endMs = Date.parse(item.endTime)
  const extensions: AdminAuctionExtension[] = Array.from({ length: item.extensionCount }, (_, index) => {
    const newEnd = endMs - (item.extensionCount - 1 - index) * 60_000
    return {
      id: `ext-${item.id}-${index + 1}`,
      triggeredByBidId: bids[index]?.id ?? null,
      oldEndAt: new Date(newEnd - 60_000).toISOString(),
      newEndAt: new Date(newEnd).toISOString(),
      extensionSeconds: 60,
      createdAt: new Date(newEnd - 70_000).toISOString(),
    }
  })

  const settlement: AdminAuctionSettlement | null =
    item.settlementStatus && item.winnerId && item.paymentDeadlineAt
      ? {
          id: `set-${item.id}`,
          winnerId: item.winnerId,
          winnerEmail: item.winnerEmail,
          winnerFullName: item.winnerFullName,
          winningBidId: bids[0]?.id ?? `bid-${item.id}-0`,
          finalPrice: item.finalPrice ?? item.currentPrice,
          currency: 'VND',
          status: item.settlementStatus,
          orderId: item.orderId,
          paymentDeadlineAt: item.paymentDeadlineAt,
          settledAt: item.endTime,
        }
      : null

  const cancelled = item.status === 'CANCELLED'
  return {
    ...detail,
    reservePrice: item.reservePrice,
    reserveMet: item.reserveMet,
    extensionCount: item.extensionCount,
    maxExtensions: item.maxExtensions,
    cancelledBy: cancelled ? 'usr-003' : null,
    cancelActorType: cancelled ? 'ADMIN' : null,
    cancelReason: cancelled ? 'Cancelled by admin' : null,
    bids,
    statusHistory,
    extensions,
    settlement,
    suspiciousFlags: item.suspiciousFlags,
  }
}
