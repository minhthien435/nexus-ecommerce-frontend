// Landing / Home gọi BE thật, chỉ gồm những phần đã có trong API doc.
// Phần chưa có endpoint:
//  - flash deals, người bán uy tín: báo "Coming soon" (ném lỗi NOT_IMPLEMENTED), vì dữ liệu giả trỏ tới sản phẩm /
//    shop không có trên BE, bấm vào sẽ ra 404
//  - spotlight, từ khoá thịnh hành, số liệu ở hero (chỉ để trang trí Landing): vẫn lấy từ mock, xem api/index.ts
import type { ApiEnvelope, Auction, FlashDeals, PageParams, Paginated, PaginationMeta, Seller } from '@/types'
import { ApiError } from './client/errors'
import { getCategories, searchProducts } from './catalog.api'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'
import type { GetAuctionsParams, GetFeaturedProductsParams } from './mock/landing.mock'

const toList = <T>({ data, meta }: ApiEnvelope<T[]>): Paginated<T> => ({ items: data, meta: meta as PaginationMeta })

// GET /auctions (kế hoạch BE Sprint 3.2, mục 4.1; trước là /auction/sessions). BE làm xong ở tuần 2, tới lúc đó vẫn 404 → Coming soon.
export async function getAuctions({ status = 'LIVE', page = 1, limit = 10, sort }: GetAuctionsParams = {}) {
  return toList(await http.get<Auction[]>(ENDPOINTS.auction.list, { params: { status, page, limit, sort }, auth: false }))
}

// API doc §4.1. NEX-202 chỉ có sort newest / price_asc / price_desc, chưa có "phổ biến" nên dùng thứ tự mặc định của BE.
export async function getFeaturedProducts({ categoryId, page = 1, limit = 10 }: GetFeaturedProductsParams = {}) {
  return searchProducts({ categoryId: categoryId ?? undefined, page, limit })
}

export async function getNewArrivals({ page = 1, limit = 4 }: PageParams = {}) {
  return searchProducts({ page, limit, sort: 'newest' })
}

export { getCategories }

const comingSoon = () => new ApiError({ statusCode: 501, errorCode: 'NOT_IMPLEMENTED', message: 'This feature is coming soon.' })

// TODO: BE chưa có API flash deals / người bán uy tín. Có thì gọi ở đây.
export async function getFlashDeals(_params: PageParams = {}): Promise<FlashDeals> {
  throw comingSoon()
}

export async function getTrustedSellers(_params: { limit?: number } = {}): Promise<Seller[]> {
  throw comingSoon()
}
