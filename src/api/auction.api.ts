// API module cho phòng và danh sách đấu giá (FE-307, NEX-303, NEX-304)
// Endpoint chuẩn: /auctions (GET list, GET detail, POST bids) theo biên bản FE-BE 23/10 và đặc tả §5.2
import type { ApiEnvelope, Auction, Paginated, PaginationMeta, TrustLevelKey } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

/**
 * Cấp uy tín người bán: BE (AuctionService.computeTrustLevel) trả TOP_SELLER / TRUSTED / STANDARD / NEW, FE dùng
 * TrustLevelKey (VIP / TRUSTED / STANDARD …). Đổi THEO TÊN, không tính lại từ reputationScore: ngưỡng TRUSTED của FE
 * (80) khác BE (70), tính lại sẽ hạ nhầm shop 70–79 điểm. NEW (< 50 điểm, hiếm vì không tạo được phiên) coi như STANDARD.
 * Key đã là của FE (mock) thì giữ nguyên.
 */
const BE_TRUST_LEVEL: Record<string, TrustLevelKey> = {
  TOP_SELLER: 'VIP',
  TRUSTED: 'TRUSTED',
  STANDARD: 'STANDARD',
  NEW: 'STANDARD',
  VIP: 'VIP',
  RESTRICTED: 'RESTRICTED',
  UNTRUSTED: 'UNTRUSTED',
}

/** Phiên BE trả về: chỉ khác Auction ở trustLevel của người bán */
type RawAuctionLike<T extends Auction> = Omit<T, 'seller'> & {
  seller: Omit<Auction['seller'], 'trustLevel'> & { trustLevel?: string | null }
}

export function toAuction<T extends Auction>(raw: RawAuctionLike<T>): T {
  if (!raw.seller) return raw as T
  return { ...raw, seller: { ...raw.seller, trustLevel: BE_TRUST_LEVEL[raw.seller.trustLevel ?? ''] ?? 'STANDARD' } } as T
}

export interface BidRecord {
  id?: string
  bidderMaskedName: string
  amount: number
  status?: 'WINNING' | 'OUTBID' | 'ACCEPTED' | 'REJECTED' | string
  bidTime: string
}

/** Ảnh / mô hình 3D để xem sản phẩm 360° (BE 51ed6a3, đọc từ product.attributes.model3dUrl / spinImages) */
export interface AuctionMedia360 {
  /** File .glb, null khi chưa có */
  model3dUrl: string | null
  /** Bộ ảnh chụp quanh sản phẩm theo thứ tự (8 ảnh trở lên mới xoay được) */
  spinImages: string[]
}

export interface AuctionDetail extends Auction {
  recentBids?: BidRecord[]
  description?: string
  images?: string[]
  specs?: Array<{ name: string; value: string }>
  media360: AuctionMedia360
}

export interface ListAuctionsParams {
  status?: string
  page?: number
  limit?: number
  categoryId?: string
  minPrice?: number
  maxPrice?: number
  sort?: string
  endingSoon?: boolean
}

export interface PlaceBidResult {
  sessionId: string
  amount: number
  bidderMaskedName: string
  bidTime: string
  minNextBid?: number
}

export type ParticipationTab = 'ALL' | 'BIDDING' | 'WON'

export type AuctionSettlementStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'PAYMENT_TIMEOUT'
  | 'COMPLETED'
  | (string & {})

export interface BuyerParticipationItem {
  auction: Auction
  myHighestBid: number | null
  isLeading: boolean
  isWinner: boolean
  settlementStatus: AuctionSettlementStatus | null
  orderId: string | null
  paymentDeadlineAt: string | null
  finalPrice: number | null
}

export interface QueryParticipationsParams {
  tab?: ParticipationTab
  page?: number
  limit?: number
}

type RawPage<T> = T[] | { items: T[]; page: number; limit: number; total: number; totalPages: number }

function toPaginated<Raw, Out = Raw>(
  { data, meta }: ApiEnvelope<RawPage<Raw>>,
  page: number,
  limit: number,
  mapItem: (item: Raw) => Out,
): Paginated<Out> {
  if (Array.isArray(data)) {
    const m = (meta ?? {}) as Partial<PaginationMeta>
    const totalPages = m.totalPages ?? 1
    const current = m.page ?? page
    return {
      items: data.map(mapItem),
      meta: {
        page: current,
        limit: m.limit ?? limit,
        totalItems: m.totalItems ?? data.length,
        totalPages,
        hasNextPage: m.hasNextPage ?? current < totalPages,
        hasPrevPage: m.hasPrevPage ?? current > 1,
      },
    }
  }
  const items = data.items ?? []
  const totalPages = data.totalPages || 1
  const current = data.page ?? page
  return {
    items: items.map(mapItem),
    meta: {
      page: current,
      limit: data.limit ?? limit,
      totalItems: data.total ?? items.length,
      totalPages,
      hasNextPage: current < totalPages,
      hasPrevPage: current > 1,
    },
  }
}

// GET /auctions?status=LIVE|SCHEDULED|ENDED&page=1&limit=20
export async function listAuctions(params: ListAuctionsParams = {}): Promise<Paginated<Auction>> {
  const page = params.page ?? 1
  const limit = params.limit ?? 12
  const envelope = await http.get<RawPage<RawAuctionLike<Auction>>>(ENDPOINTS.auction.list, {
    params: {
      status: params.status,
      page,
      limit,
      categoryId: params.categoryId,
      minPrice: params.minPrice,
      maxPrice: params.maxPrice,
      sort: params.sort,
      endingSoon: params.endingSoon ? 'true' : undefined,
    },
    auth: false,
  })
  return toPaginated(envelope, page, limit, (item) => toAuction(item))
}

// GET /auctions/:id: lấy chi tiết phiên đấu giá và lịch sử bids gần nhất
export async function getAuction(id: string): Promise<AuctionDetail> {
  const { data } = await http.get<RawAuctionLike<AuctionDetail>>(ENDPOINTS.auction.detail(id), { auth: false })
  return toAuction(data)
}

interface RawBidRecord {
  id?: string
  bidderMaskedName?: string
  amount: number | string
  status?: string
  bidTime?: string
  placedAt?: string
}

const toBidRecord = (raw: RawBidRecord): BidRecord => ({
  id: raw.id,
  bidderMaskedName: raw.bidderMaskedName ?? 'Bidder',
  amount: Number(raw.amount),
  status: raw.status,
  bidTime: raw.bidTime ?? raw.placedAt ?? '',
})

// GET /auctions/:idOrCode/bids?page&limit: lịch sử đặt giá phân trang (mặc định 20 / trang)
export async function getBidHistory(idOrCode: string, page = 1, limit = 20): Promise<Paginated<BidRecord>> {
  const envelope = await http.get<RawPage<RawBidRecord>>(ENDPOINTS.auction.bids(idOrCode), {
    params: { page, limit },
    auth: false,
  })
  return toPaginated(envelope, page, limit, toBidRecord)
}

interface RawParticipationItem {
  auction: RawAuctionLike<Auction>
  myHighestBid?: number | string | null
  isLeading?: boolean
  isWinner?: boolean
  settlementStatus?: AuctionSettlementStatus | null
  orderId?: string | null
  paymentDeadlineAt?: string | null
  finalPrice?: number | string | null
}

const toNullableNumber = (value: number | string | null | undefined): number | null => {
  if (value == null || value === '') return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

const toParticipationItem = (raw: RawParticipationItem): BuyerParticipationItem => ({
  auction: toAuction(raw.auction),
  myHighestBid: toNullableNumber(raw.myHighestBid),
  isLeading: Boolean(raw.isLeading),
  isWinner: Boolean(raw.isWinner),
  settlementStatus: raw.settlementStatus ?? null,
  orderId: raw.orderId ?? null,
  paymentDeadlineAt: raw.paymentDeadlineAt ?? null,
  finalPrice: toNullableNumber(raw.finalPrice),
})

// GET /auctions/me/participations?tab=ALL|BIDDING|WON&page&limit: danh sách phiên đấu giá người mua tham gia / thắng (A4)
export async function getMyParticipations(
  params: QueryParticipationsParams = {},
): Promise<Paginated<BuyerParticipationItem>> {
  const page = params.page ?? 1
  const limit = params.limit ?? 12
  const tab = params.tab ?? 'BIDDING'
  const envelope = await http.get<RawPage<RawParticipationItem>>(ENDPOINTS.auction.myParticipations, {
    params: { tab, page, limit },
  })
  return toPaginated(envelope, page, limit, toParticipationItem)
}

// POST /auctions/:id/bids: đặt giá thầu (API §5.2.3, BE 2b2e3cb)
export async function placeBid(id: string, bidAmount: number): Promise<PlaceBidResult> {
  // BE PlaceBidDto chỉ nhận { amount } và bật forbidNonWhitelisted: gửi thêm field nào là 400
  const { data } = await http.post<any>(ENDPOINTS.auction.bids(id), { amount: bidAmount })

  // Chuẩn hóa dữ liệu trả về từ backend { bid: { amount, placedAt, ... }, minNextBid } hoặc mock
  const rawAmount = data?.bid?.amount ?? data?.amount ?? bidAmount
  const amount = Number(rawAmount)
  const bidTime = data?.bid?.placedAt ?? data?.bidTime ?? new Date().toISOString()
  const sessionId = data?.sessionId ?? data?.bid?.auctionId ?? id
  const bidderMaskedName = data?.bidderMaskedName ?? 'You'
  const minNextBid = data?.minNextBid != null ? Number(data.minNextBid) : undefined

  return {
    sessionId,
    amount: Number.isFinite(amount) ? amount : bidAmount,
    bidderMaskedName,
    bidTime: typeof bidTime === 'string' ? bidTime : new Date(bidTime).toISOString(),
    minNextBid,
  }
}
