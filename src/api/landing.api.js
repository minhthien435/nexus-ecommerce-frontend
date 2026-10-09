// Landing Page gọi BE thật, chỉ gồm những phần đã có trong API doc.
// Phần chưa có endpoint (spotlight, flash deals, trusted sellers, trending keywords, stats)
// vẫn lấy từ mock, xem api/index.js.
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

const toList = ({ data, meta }) => ({ items: data, meta })

// API doc §5.2. Lưu ý: kế hoạch BMAD dùng trạng thái ACTIVE thay cho LIVE, cần BE chốt.
export async function getAuctions({ status = 'LIVE', page = 1, limit = 10, sort } = {}) {
  return toList(await http.get(ENDPOINTS.auction.sessions, { params: { status, page, limit, sort }, auth: false }))
}

// API doc §4.1. Giá trị sort "popular" / "newest" chưa có trong doc, cần BE chốt.
export async function getFeaturedProducts({ categoryId, page = 1, limit = 10 } = {}) {
  return toList(
    await http.get(ENDPOINTS.catalog.products, { params: { categoryId, page, limit, sort: 'popular' }, auth: false }),
  )
}

export async function getNewArrivals({ page = 1, limit = 4 } = {}) {
  return toList(await http.get(ENDPOINTS.catalog.products, { params: { page, limit, sort: 'newest' }, auth: false }))
}

export async function getCategories() {
  const { data } = await http.get(ENDPOINTS.catalog.categories, { auth: false })
  return data
}
