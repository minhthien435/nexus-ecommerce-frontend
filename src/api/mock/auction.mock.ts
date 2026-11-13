// Dữ liệu giả lập cho phòng đấu giá và danh sách (FE-307)
import type { Auction, Paginated } from '@/types'
import { ApiError } from '../client/errors'
import type { AuctionDetail, BidRecord, ListAuctionsParams, PlaceBidResult } from '../auction.api'
import { mockDelay, resource, type AuctionRecord } from './store'
import { paginate, sortItems } from './query'
import { categoryIdsOf } from './catalogData'
import { allShops } from './shopData'

const DEMO_START = Date.now()
const minutesFromStart = (minutes: number) => new Date(DEMO_START + minutes * 60_000).toISOString()

function toAuction({ startsInMinutes, endsInMinutes, ...auction }: AuctionRecord): Auction {
  const endTime = minutesFromStart(endsInMinutes)
  const startTime = startsInMinutes == null ? null : minutesFromStart(startsInMinutes)
  const status = auction.status === 'LIVE' && new Date(endTime) <= new Date() ? 'ENDED' : auction.status
  const shop = allShops().find((s) => s.productSellerId === auction.seller.id)
  return {
    ...auction,
    seller: {
      ...auction.seller,
      shopSlug: shop?.slug ?? null,
    },
    status,
    startTime,
    endTime,
  }
}

const MOCK_BIDDERS = ['T***n', 'M***h', 'K***a', 'H***g', 'L***m', 'D***n', 'P***c', 'Q***y']
const DEFAULT_MOCK_BIDS: Record<string, BidRecord[]> = {}

function getMockBidsForAuction(raw: AuctionRecord): BidRecord[] {
  if (DEFAULT_MOCK_BIDS[raw.id]) return DEFAULT_MOCK_BIDS[raw.id]

  const count = Math.max(0, raw.bidCount ?? 0)
  if (count === 0) {
    DEFAULT_MOCK_BIDS[raw.id] = []
    return DEFAULT_MOCK_BIDS[raw.id]
  }

  const step = Math.max(1, raw.bidStep || 100_000)
  const list: BidRecord[] = []
  for (let i = 0; i < count; i += 1) {
    const amount = Math.max(raw.startPrice, raw.currentPrice - i * step)
    const bidderMaskedName =
      i === 0 && raw.highestBidderMasked
        ? raw.highestBidderMasked
        : MOCK_BIDDERS[i % MOCK_BIDDERS.length]
    list.push({
      id: `${raw.id}-bid-${count - i}`,
      bidderMaskedName,
      amount,
      status: i === 0 ? 'WINNING' : 'OUTBID',
      bidTime: new Date(DEMO_START - (i + 1) * 90_000).toISOString(),
    })
  }
  DEFAULT_MOCK_BIDS[raw.id] = list
  return list
}

// GET /auctions
export async function listAuctions({
  status = 'LIVE',
  page = 1,
  limit = 12,
  categoryId,
  minPrice,
  maxPrice,
  sort = 'ending_soon',
  endingSoon = false,
}: ListAuctionsParams = {}): Promise<Paginated<Auction>> {
  await mockDelay()
  let list = (await resource('auctions').all()).map(toAuction)

  if (status) {
    const norm = status.toUpperCase()
    list = list.filter((a) => {
      if (norm === 'UPCOMING' || norm === 'SCHEDULED') {
        return a.status === 'SCHEDULED' || (a.status as string) === 'UPCOMING'
      }
      return a.status === norm
    })
  }

  if (categoryId) {
    const validCats = await categoryIdsOf(categoryId)
    list = list.filter((a) => validCats.has(a.product.categoryId))
  }

  if (minPrice != null) {
    list = list.filter((a) => a.currentPrice >= minPrice)
  }

  if (maxPrice != null) {
    list = list.filter((a) => a.currentPrice <= maxPrice)
  }

  if (endingSoon) {
    const oneHour = 60 * 60_000
    list = list.filter((a) => {
      const remaining = new Date(a.endTime).getTime() - Date.now()
      return remaining > 0 && remaining <= oneHour
    })
  }

  return paginate(sortItems(list, sort), { page, limit })
}

// GET /auctions/:id
export async function getAuction(id: string): Promise<AuctionDetail> {
  await mockDelay()
  const records = await resource('auctions').all()
  const raw = records.find((a) => a.id === id)
  if (!raw) {
    throw new ApiError({ statusCode: 404, errorCode: 'AUCTION_NOT_FOUND', message: 'Không tìm thấy phiên đấu giá' })
  }

  const base = toAuction(raw)
  const bids = getMockBidsForAuction(raw).slice(0, 10)

  return {
    ...base,
    recentBids: bids,
    description:
      'Phiên đấu giá bảo chứng chính hãng bởi Nexus Escrow. Sản phẩm nguyên bản 100%, đầy đủ giấy tờ phụ kiện kiểm định, bảo hành 12 tháng tại các trung tâm uỷ quyền.',
    images: [
      base.product.imageUrl,
      base.product.imageUrl,
      base.product.imageUrl,
    ],
    specs: [
      { name: 'Thương hiệu / Model', value: base.product.name },
      { name: 'Tình trạng', value: 'Đã qua sử dụng - Như mới 99%' },
      { name: 'Phụ kiện kèm theo', value: 'Full Box, Thẻ kiểm định, Giấy bảo hành' },
      { name: 'Chính sách bảo chứng', value: 'Nexus Escrow 100% hoàn tiền nếu không chuẩn mô tả' },
    ],
    // Mock để thử khung xem 360°: auc-001 có mô hình 3D mẫu của Google (model-viewer); auc-003 có 8 "ảnh xoay"
    // (lặp ảnh chính vì mock không có ảnh chụp quanh sản phẩm, chỉ để thử giao diện kéo / tự xoay). Các phiên khác chỉ có ảnh
    media360: {
      model3dUrl: id === 'auc-001' ? 'https://modelviewer.dev/shared-assets/models/Astronaut.glb' : null,
      spinImages: id === 'auc-003' ? Array.from({ length: 8 }, () => base.product.imageUrl) : [],
    },
  }
}

// GET /auctions/:idOrCode/bids?page&limit
export async function getBidHistory(idOrCode: string, page = 1, limit = 20): Promise<Paginated<BidRecord>> {
  await mockDelay()
  const records = await resource('auctions').all()
  const raw = records.find((a) => a.id === idOrCode || a.product.slug === idOrCode)
  if (!raw) {
    throw new ApiError({ statusCode: 404, errorCode: 'AUCTION_NOT_FOUND', message: 'Auction was not found' })
  }
  return paginate(getMockBidsForAuction(raw), { page, limit })
}

// POST /auctions/:id/bids
export async function placeBid(id: string, bidAmount: number): Promise<PlaceBidResult> {
  await mockDelay()
  const records = await resource('auctions').all()
  const raw = records.find((a) => a.id === id)
  if (!raw) {
    throw new ApiError({ statusCode: 404, errorCode: 'AUCTION_NOT_FOUND', message: 'Phiên đấu giá không tồn tại' })
  }

  const minRequired = raw.minNextBid ?? (raw.currentPrice + (raw.bidStep ?? 0))
  if (bidAmount < minRequired) {
    throw new ApiError({
      statusCode: 409,
      errorCode: 'BID_TOO_LOW',
      message: 'Giá đặt thấp hơn mức tối thiểu',
      minNextBid: minRequired,
    })
  }

  raw.currentPrice = bidAmount
  raw.minNextBid = bidAmount + raw.bidStep
  raw.bidCount = (raw.bidCount ?? 0) + 1
  raw.highestBidderMasked = 'You (B***r)'

  const bids = getMockBidsForAuction(raw)
  for (const prev of bids) {
    if (prev.status === 'WINNING') prev.status = 'OUTBID'
  }
  bids.unshift({
    id: `${raw.id}-bid-${Date.now()}`,
    bidderMaskedName: 'You (B***r)',
    amount: bidAmount,
    status: 'WINNING',
    bidTime: new Date().toISOString(),
  })

  return {
    sessionId: id,
    amount: bidAmount,
    bidderMaskedName: 'You (B***r)',
    bidTime: new Date().toISOString(),
  }
}
