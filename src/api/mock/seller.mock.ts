// Sản phẩm của Seller và quản lý phiên đấu giá mẫu (cùng dạng seller.api.ts), dùng khi BE chưa xong.
import type { Auction, AuctionStatus, CreateAuctionBody, CreatedAuction, Paginated, Product, UpdateAuctionBody } from '@/types'
import { ApiError } from '../client/errors'
import seedProducts from './seed/products.json'
import { paginate, sortItems } from './query'
import { mockDelay, resource, type AuctionRecord } from './store'
import type { GetMyAuctionsParams } from '../seller.api'

const products = (seedProducts as Product[]).slice(0, 12).map((p, i) => ({
  ...p,
  isAuctionEligible: i % 4 !== 3 && p.availableQuantity > 0,
}))

export async function getMyProducts(_sellerId: string): Promise<Paginated<Product>> {
  await mockDelay()
  return paginate(products, { page: 1, limit: 100 })
}

export async function createAuction(body: CreateAuctionBody): Promise<CreatedAuction> {
  await mockDelay()
  const products = await resource('products').all()
  const prod = products.find((p) => p.id === body.skuId || p.slug?.includes(body.skuId)) ?? products[0]

  const now = Date.now()
  const startMs = new Date(body.startsAt).getTime()
  const endMs = new Date(body.endsAt).getTime()
  const startsInMinutes = Math.round((startMs - now) / 60000)
  const endsInMinutes = Math.round((endMs - now) / 60000)
  const status = startsInMinutes <= 0 ? 'LIVE' : 'SCHEDULED'

  const record = await resource('auctions').create({
    status,
    product: {
      name: prod?.name ?? 'Sản phẩm đấu giá',
      slug: prod?.slug ?? `sku-${body.skuId}`,
      imageUrl: prod?.imageUrl ?? '/mock-images/placeholder.jpg',
      categoryId: prod?.categoryId ?? 'cat-default',
    },
    seller: {
      id: prod?.seller?.id ?? 'seller-demo',
      shopName: prod?.seller?.shopName ?? 'Nexus Demo Seller',
      trustLevel: 'VIP',
      reputationScore: 95,
    },
    startPrice: body.startPrice,
    currentPrice: body.startPrice,
    bidStep: body.bidIncrement,
    minNextBid: body.startPrice + body.bidIncrement,
    bidCount: 0,
    bidderCount: 0,
    highestBidderMasked: null,
    isSpotlight: false,
    startsInMinutes: startsInMinutes <= 0 ? null : startsInMinutes,
    endsInMinutes: Math.max(1, endsInMinutes),
  })

  return {
    id: record.id,
    status: record.status as AuctionStatus,
    skuId: body.skuId,
    productId: prod?.id,
    startPrice: body.startPrice,
    reservePrice: body.reservePrice,
    bidIncrement: body.bidIncrement,
    bidStep: body.bidIncrement,
    startsAt: body.startsAt,
    endsAt: body.endsAt,
    startTime: body.startsAt,
    endTime: body.endsAt,
  }
}

const DEMO_START = Date.now()
const minutesFromStart = (minutes: number) => new Date(DEMO_START + minutes * 60_000).toISOString()

function toAuction({ startsInMinutes, endsInMinutes, ...auction }: AuctionRecord): Auction {
  const endTime = minutesFromStart(endsInMinutes)
  const startTime = startsInMinutes == null ? null : minutesFromStart(startsInMinutes)
  const status = auction.status === 'LIVE' && new Date(endTime) <= new Date() ? 'ENDED' : auction.status
  return { ...auction, status, startTime, endTime }
}

export async function getMyAuctions({
  status,
  page = 1,
  limit = 10,
}: GetMyAuctionsParams = {}): Promise<Paginated<Auction>> {
  await mockDelay()
  let list = (await resource('auctions').all()).map(toAuction)

  if (status) {
    const norm = status.toUpperCase();
    list = list.filter((a) => {
      if (norm === 'UPCOMING' || norm === 'SCHEDULED') {
        return a.status === 'SCHEDULED' || (a.status as string) === 'UPCOMING';
      }
      if (norm === 'ENDED') {
        return a.status === 'ENDED' || a.status === 'SETTLED' || a.status === 'FAILED';
      }
      return a.status === norm;
    });
  }

  return paginate(sortItems(list, 'ending_soon'), { page, limit })
}

export async function endAuctionEarly(id: string): Promise<Auction> {
  await mockDelay()
  const records = await resource('auctions').all()
  const target = records.find((a) => a.id === id)
  if (target) {
    target.status = 'ENDED'
    target.endsInMinutes = 0
    return toAuction(target)
  }
  throw new Error('Không tìm thấy phiên đấu giá')
}

export async function cancelAuction(id: string, _reason?: string): Promise<{ success: boolean; message?: string }> {
  await mockDelay()
  const records = await resource('auctions').all()
  const target = records.find((a) => a.id === id)
  if (target) {
    if ((target.bidCount ?? 0) > 0) {
      throw new Error('AUCTION_CANCEL_HAS_BIDS')
    }
    target.status = 'CANCELLED'
    return { success: true }
  }
  throw new Error('AUCTION_NOT_FOUND')
}

// Như BE AuctionService.update: chỉ phiên chưa bắt đầu; thời lượng 60 phút – 168 giờ, kết thúc ở tương lai;
// giá sàn ≥ giá khởi điểm (mock không lưu giá sàn nên chỉ kiểm tra khi có gửi giá sàn)
export async function updateAuction(id: string, body: UpdateAuctionBody): Promise<Auction> {
  await mockDelay()
  const fail = (statusCode: number, errorCode: string, message: string) => new ApiError({ statusCode, errorCode, message })
  const target = (await resource('auctions').all()).find((a) => a.id === id || a.code === id)
  if (!target) throw fail(404, 'AUCTION_NOT_FOUND', 'Auction not found')
  const current = toAuction(target)
  if (current.status !== 'SCHEDULED' || (current.startTime && new Date(current.startTime) <= new Date()))
    throw fail(409, 'AUCTION_ALREADY_STARTED', 'Auction has already started')
  const startsAt = body.startsAt ? new Date(body.startsAt) : new Date(current.startTime ?? Date.now())
  const endsAt = body.endsAt ? new Date(body.endsAt) : new Date(current.endTime)
  const duration = endsAt.getTime() - startsAt.getTime()
  if (startsAt <= new Date() || endsAt <= new Date() || duration < 60 * 60_000 || duration > 168 * 3_600_000)
    throw fail(400, 'INVALID_AUCTION_SCHEDULE', 'Invalid auction schedule')
  if (body.reservePrice != null && body.reservePrice < (body.startPrice ?? target.startPrice))
    throw fail(400, 'INVALID_RESERVE_PRICE', 'Reserve price must be at least the start price')
  const startPrice = body.startPrice ?? target.startPrice
  const bidStep = body.bidIncrement ?? target.bidStep
  Object.assign(target, {
    startPrice,
    currentPrice: startPrice,
    bidStep,
    minNextBid: startPrice + bidStep,
    startsInMinutes: Math.round((startsAt.getTime() - DEMO_START) / 60000),
    endsInMinutes: Math.round((endsAt.getTime() - DEMO_START) / 60000),
  })
  return toAuction(target)
}
