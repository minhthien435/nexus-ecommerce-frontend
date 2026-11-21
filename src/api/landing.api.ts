// Landing / Home gọi BE thật.
//  - Flash deals: GET /flash-deals/active (BE-FD-02); Top Sellers: GET /catalog/shops/trusted (BE-TS-01)
//  - spotlight, từ khoá thịnh hành, số liệu ở hero (chỉ để trang trí Landing): vẫn lấy từ mock, xem api/index.ts
import type { FlashDeals, PageParams, Seller } from '@/types'
import { toTrustedSeller, type RawTrustedSellerPage } from '@/utils/sellers'
import { listAuctions } from './auction.api'
import { getCategories, searchProducts } from './catalog.api'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'
import { getActiveFlashDeals } from './flashDeal.api'
import type { GetAuctionsParams, GetFeaturedProductsParams } from './mock/landing.mock'

// GET /auctions (BE 90af2ab): data là { items, page, limit, total, totalPages }, dùng chung cách đọc với trang đấu giá
export async function getAuctions({ status = 'LIVE', page = 1, limit = 10, sort }: GetAuctionsParams = {}) {
  return listAuctions({ status, page, limit, sort })
}

// API doc §4.1. NEX-202 chỉ có sort newest / price_asc / price_desc, chưa có "phổ biến" nên dùng thứ tự mặc định của BE.
export async function getFeaturedProducts({ categoryId, page = 1, limit = 10 }: GetFeaturedProductsParams = {}) {
  return searchProducts({ categoryId: categoryId ?? undefined, page, limit })
}

export async function getNewArrivals({ page = 1, limit = 4 }: PageParams = {}) {
  return searchProducts({ page, limit, sort: 'newest' })
}

export { getCategories }

// Khối Flash Deals ở Home: các deal của đợt đang chạy (không có đợt nào thì items rỗng, endTime null)
export async function getFlashDeals({ page = 1, limit = 4 }: PageParams = {}): Promise<FlashDeals> {
  return getActiveFlashDeals({ page, limit })
}

// GET /catalog/shops/trusted?limit (1..12): shop ACTIVE xếp theo uy tín, đánh giá. BE trả { items, page, … } trong data
export async function getTrustedSellers({ limit = 4 }: { limit?: number } = {}): Promise<Seller[]> {
  const { data } = await http.get<RawTrustedSellerPage>(ENDPOINTS.shops.trusted, { params: { limit }, auth: false })
  return data.items.map(toTrustedSeller)
}
