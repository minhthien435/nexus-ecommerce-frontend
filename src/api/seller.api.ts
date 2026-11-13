// Khu Seller gọi BE thật (FE-307, FE-309: quản lý và tạo phiên đấu giá, NEX-303.1). Cần role SELLER (BE kiểm tra).
import type { ApiEnvelope, Auction, AuctionStatus, CreateAuctionBody, CreatedAuction, Paginated, PaginationMeta, Product } from '@/types'
import { searchProducts } from './catalog.api'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

// GET /catalog/products?sellerId= (biên bản FE-BE 23/10, điểm 9).
export async function getMyProducts(sellerId: string): Promise<Paginated<Product>> {
  return searchProducts({ sellerId, page: 1, limit: 100 })
}

interface RawAuction {
  id: string
  code?: string
  productId?: string
  skuId?: string
  status?: AuctionStatus
  startPrice?: number | string
  reservePrice?: number | string
  bidIncrement?: number | string
  bidStep?: number | string
  startsAt?: string
  endsAt?: string
  startTime?: string
  endTime?: string
}

// POST /auctions (Seller tạo phiên đúng DTO BE Sprint 3.2).
export async function createAuction(body: CreateAuctionBody): Promise<CreatedAuction> {
  const { data } = await http.post<RawAuction>(ENDPOINTS.auction.create, body)
  return {
    id: data.id,
    skuId: data.skuId ?? body.skuId,
    productId: data.productId,
    status: data.status ?? 'SCHEDULED',
    startPrice: Number(data.startPrice ?? body.startPrice),
    reservePrice: Number(data.reservePrice ?? body.reservePrice),
    bidIncrement: Number(data.bidIncrement ?? body.bidIncrement),
    bidStep: Number(data.bidIncrement ?? body.bidIncrement),
    startsAt: data.startsAt ?? body.startsAt,
    endsAt: data.endsAt ?? body.endsAt,
    startTime: data.startsAt ?? body.startsAt,
    endTime: data.endsAt ?? body.endsAt,
  }
}

export interface GetMyAuctionsParams {
  status?: string
  page?: number
  limit?: number
  sellerId?: string
}

type RawAuctionPage = Auction[] | { items: Auction[]; page: number; limit: number; total: number; totalPages: number }

function toPage({ data, meta }: ApiEnvelope<RawAuctionPage>, page: number, limit: number): Paginated<Auction> {
  if (Array.isArray(data)) {
    const m = (meta ?? {}) as Partial<PaginationMeta>
    const totalPages = m.totalPages ?? 1
    const current = m.page ?? page
    return {
      items: data,
      meta: {
        page: current,
        limit: m.limit ?? limit,
        totalItems: m.totalItems ?? data.length,
        totalPages,
        hasNextPage: current < totalPages,
        hasPrevPage: current > 1,
      },
    }
  }
  const totalPages = data.totalPages || 1
  return {
    items: data.items,
    meta: {
      page: data.page,
      limit: data.limit,
      totalItems: data.total,
      totalPages,
      hasNextPage: data.page < totalPages,
      hasPrevPage: data.page > 1,
    },
  }
}

// GET /auctions?sellerId=...&status=...: Lấy danh sách phiên đấu giá của shop
export async function getMyAuctions(params: GetMyAuctionsParams = {}): Promise<Paginated<Auction>> {
  const page = params.page ?? 1
  const limit = params.limit ?? 10
  const envelope = await http.get<RawAuctionPage>(ENDPOINTS.auction.list, {
    params: {
      sellerId: params.sellerId,
      status: params.status,
      page,
      limit,
    },
  })
  return toPage(envelope, page, limit)
}

// POST /auctions/:id/end: Kết thúc sớm phiên đấu giá đang LIVE
export async function endAuctionEarly(id: string): Promise<Auction> {
  const { data } = await http.post<Auction>(`${ENDPOINTS.auction.detail(id)}/end`)
  return data
}

// POST /auctions/:idOrCode/cancel: Hủy phiên đấu giá (chỉ khi chưa có ai đặt giá)
export async function cancelAuction(idOrCode: string, reason?: string): Promise<{ success: boolean; message?: string }> {
  const { data } = await http.post<{ success: boolean; message?: string }>(`${ENDPOINTS.auction.detail(idOrCode)}/cancel`, {
    reason: reason?.trim() || undefined,
  })
  return data
}
