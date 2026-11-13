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

const DEFAULT_MOCK_BIDS: Record<string, BidRecord[]> = {
  'auc-001': [
    { bidderMaskedName: 'T***n', amount: 285_000_000, bidTime: new Date(Date.now() - 60_000).toISOString() },
    { bidderMaskedName: 'M***h', amount: 284_000_000, bidTime: new Date(Date.now() - 150_000).toISOString() },
    { bidderMaskedName: 'K***a', amount: 283_000_000, bidTime: new Date(Date.now() - 320_000).toISOString() },
    { bidderMaskedName: 'H***g', amount: 280_000_000, bidTime: new Date(Date.now() - 600_000).toISOString() },
  ],
  'auc-002': [
    { bidderMaskedName: 'H***g', amount: 34_500_000, bidTime: new Date(Date.now() - 120_000).toISOString() },
    { bidderMaskedName: 'L***m', amount: 34_000_000, bidTime: new Date(Date.now() - 400_000).toISOString() },
    { bidderMaskedName: 'D***n', amount: 33_500_000, bidTime: new Date(Date.now() - 800_000).toISOString() },
  ],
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
  const bids = DEFAULT_MOCK_BIDS[id] || [
    { bidderMaskedName: base.highestBidderMasked ?? 'T***o', amount: base.currentPrice, bidTime: new Date().toISOString() },
  ]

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

  if (!DEFAULT_MOCK_BIDS[id]) {
    DEFAULT_MOCK_BIDS[id] = []
  }
  DEFAULT_MOCK_BIDS[id].unshift({
    bidderMaskedName: 'You (B***r)',
    amount: bidAmount,
    bidTime: new Date().toISOString(),
  })

  return {
    sessionId: id,
    amount: bidAmount,
    bidderMaskedName: 'You (B***r)',
    bidTime: new Date().toISOString(),
  }
}
