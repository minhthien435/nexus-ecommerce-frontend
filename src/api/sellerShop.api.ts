// Mở shop và hồ sơ shop của chính seller (kế hoạch Seller Shop §2.2, hợp đồng §4.1).
// BE CHƯA CÓ: khi chạy dev mà BE chưa có route, api/index.ts tự dùng bản mock (nhãn "Sample data").
import type { MyShop, RegisteredShop, RegisterShopBody, UpdateShopBody } from '@/types'
import { isApiError, isComingSoon } from './client/errors'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

const toMyShop = (raw: MyShop): MyShop => ({
  ...raw,
  reputationScore: Number(raw.reputationScore),
  ratingAvg: Number(raw.ratingAvg),
  totalProducts: Number(raw.totalProducts ?? 0),
  activeAuctionsCount: Number(raw.activeAuctionsCount ?? 0),
})

// POST /identity/seller/register: người mua mở shop. Thành công thì BE cấp quyền SELLER (FE làm mới phiên để nhận quyền).
// Lỗi 409: tài khoản đã có shop, hoặc tên shop đã có người dùng
export async function registerShop(body: RegisterShopBody): Promise<RegisteredShop> {
  const { data } = await http.post<RegisteredShop>(ENDPOINTS.sellerShop.register, body)
  return { ...data, reputationScore: Number(data.reputationScore) }
}

// GET /identity/seller/shop/me → null khi seller chưa mở shop (seller có từ trước Onboarding).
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

// PATCH /identity/seller/shop/me → shop sau khi sửa (dùng luôn, không GET lại)
export async function updateMyShop(body: UpdateShopBody): Promise<MyShop> {
  const { data } = await http.patch<MyShop>(ENDPOINTS.sellerShop.me, body)
  return toMyShop(data)
}
