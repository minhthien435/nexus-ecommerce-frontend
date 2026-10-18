// Landing Page gọi BE thật, chỉ gồm những phần đã có trong API doc.
// Phần chưa có endpoint (spotlight, flash deals, trusted sellers, trending keywords, stats)
// vẫn lấy từ mock, xem api/index.ts.
import type { ApiEnvelope, Auction, PageParams, Paginated, PaginationMeta } from '@/types'
import { getCategories, searchProducts } from './catalog.api'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'
import type { GetAuctionsParams, GetFeaturedProductsParams } from './mock/landing.mock'

const toList = <T>({ data, meta }: ApiEnvelope<T[]>): Paginated<T> => ({ items: data, meta: meta as PaginationMeta })

// API doc §5.2. Lưu ý: kế hoạch BMAD dùng trạng thái ACTIVE thay cho LIVE, cần BE chốt.
export async function getAuctions({ status = 'LIVE', page = 1, limit = 10, sort }: GetAuctionsParams = {}) {
  return toList(await http.get<Auction[]>(ENDPOINTS.auction.sessions, { params: { status, page, limit, sort }, auth: false }))
}

// API doc §4.1. NEX-202 chỉ có sort newest / price_asc / price_desc, chưa có "phổ biến" nên dùng thứ tự mặc định của BE.
export async function getFeaturedProducts({ categoryId, page = 1, limit = 10 }: GetFeaturedProductsParams = {}) {
  return searchProducts({ categoryId: categoryId ?? undefined, page, limit })
}

export async function getNewArrivals({ page = 1, limit = 4 }: PageParams = {}) {
  return searchProducts({ page, limit, sort: 'newest' })
}

export { getCategories }
