// Mở shop và hồ sơ shop của chính seller (BE 9a819c8: SellerShopController, kế hoạch Seller Shop §2.2).
// Dữ liệu giữ đúng SellerShopView của BE, chỉ đổi số dạng chuỗi sang number.
// BE chưa có route (chạy dev) thì api/index.ts tự dùng bản mock (nhãn "Sample data").
import type { MyShop, RegisteredShop, RegisterShopBody, UpdateShopBody } from '@/types'
import { isApiError, isComingSoon } from './client/errors'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

// ratingAvg là numeric(3,2) trong DB: có thể về dạng chuỗi "4.90"
const toMyShop = <T extends MyShop>(raw: T): T => ({ ...raw, ratingAvg: Number(raw.ratingAvg), reputationScore: Number(raw.reputationScore) })

// POST /identity/seller/register: người mua mở shop. Thành công thì BE cấp quyền SELLER và trả roles mới.
// Lỗi 409 (câu tiếng Việt, FE dịch ở client/messages.ts): tài khoản đã có shop / tên shop / link shop đã có người dùng
export async function registerShop(body: RegisterShopBody): Promise<RegisteredShop> {
  const { data } = await http.post<RegisteredShop>(ENDPOINTS.sellerShop.register, body)
  return toMyShop(data)
}

// GET /identity/seller/shop/me (cần quyền SELLER) → null khi seller chưa mở shop (BE 404 "Không tìm thấy cửa hàng").
// BE chưa có route (404 NOT_IMPLEMENTED, isComingSoon): ném tiếp để dev tự dùng dữ liệu mẫu
export async function getMyShop(): Promise<MyShop | null> {
  try {
    const { data } = await http.get<MyShop>(ENDPOINTS.sellerShop.me)
    return toMyShop(data)
  } catch (e) {
    if (isApiError(e) && e.statusCode === 404 && !isComingSoon(e)) return null
    throw e
  }
}

// PATCH /identity/seller/shop/me → shop sau khi sửa (dùng luôn, không GET lại). null = xoá giá trị
export async function updateMyShop(body: UpdateShopBody): Promise<MyShop> {
  const { data } = await http.patch<MyShop>(ENDPOINTS.sellerShop.me, body)
  return toMyShop(data)
}
