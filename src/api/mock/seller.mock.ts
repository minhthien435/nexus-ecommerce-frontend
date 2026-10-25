// Sản phẩm của Seller và quản lý phiên đấu giá mẫu (cùng dạng seller.api.ts), dùng khi BE chưa xong.
import type { Auction, AuctionStatus, CreateAuctionBody, CreatedAuction, Paginated, Product } from '@/types'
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
  const prod = products.find((p) => p.id === body.productId)

  const now = Date.now()
  const startMs = new Date(body.startTime).getTime()
  const endMs = new Date(body.endTime).getTime()
  const startsInMinutes = Math.round((startMs - now) / 60000)
  const endsInMinutes = Math.round((endMs - now) / 60000)
  const status = startsInMinutes <= 0 ? 'LIVE' : 'SCHEDULED'

  const record = await resource('auctions').create({
    status,
    product: {
      name: prod?.name ?? 'Sản phẩm đấu giá',
      slug: prod?.slug ?? `product-${body.productId}`,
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
    bidStep: body.bidStep,
    minNextBid: body.startPrice + body.bidStep,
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
    productId: body.productId,
    startPrice: body.startPrice,
    bidStep: body.bidStep,
    startTime: body.startTime,
    endTime: body.endTime,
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
