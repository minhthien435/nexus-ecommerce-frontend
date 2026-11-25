// Mở shop và hồ sơ shop của chính seller (BE 9a819c8: SellerShopController, kế hoạch Seller Shop §2.2).
// Dữ liệu giữ đúng SellerShopView của BE, chỉ đổi số dạng chuỗi sang number.
import type {
  MyShop,
  RegisteredShop,
  RegisterShopBody,
  SellerReputationHistoryItem,
  SellerReputationHistoryQuery,
  SellerReputationHistoryResult,
  UpdateShopBody,
} from '@/types'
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
// 404 vì sai đường dẫn API (NOT_IMPLEMENTED, isComingSoon) thì vẫn báo lỗi, không coi là chưa có shop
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
// POST /identity/seller/shop/me/close → shop CLOSED (người mua không còn thấy shop; seller không tự mở lại được)
export async function closeMyShop(): Promise<MyShop> {
  const { data } = await http.post<MyShop>(ENDPOINTS.sellerShop.close)
  return toMyShop(data)
}

export async function updateMyShop(body: UpdateShopBody): Promise<MyShop> {
  const { data } = await http.patch<MyShop>(ENDPOINTS.sellerShop.me, body)
  return toMyShop(data)
}

interface RawReputationHistoryMeta {
  page?: number
  limit?: number
  totalItems?: number
  totalPages?: number
}

interface RawReputationHistoryResult {
  currentReputationScore?: number | string
  auctionEligibilityThreshold?: number | string
  isAuctionEligible?: boolean
  history?: Array<
    Omit<SellerReputationHistoryItem, 'oldScore' | 'newScore' | 'delta' | 'createdAt'> & {
      oldScore: number | string
      newScore: number | string
      delta: number | string
      createdAt: string | Date
    }
  >
  meta?: RawReputationHistoryMeta
}

// GET /identity/seller/shop/me/reputation-history (BE-ANL-01 Duy, b4582d2)
// Trả null khi seller chưa mở shop (404 thật từ BE, không phải route chưa làm)
export async function getReputationHistory(
  query: SellerReputationHistoryQuery = {},
): Promise<SellerReputationHistoryResult | null> {
  const page = Math.max(1, query.page ?? 1)
  const limit = Math.min(100, Math.max(1, query.limit ?? 10))
  try {
    const { data } = await http.get<RawReputationHistoryResult>(ENDPOINTS.sellerShop.reputationHistory, {
      params: { page, limit },
    })
    const rawHistory = Array.isArray(data.history) ? data.history : []
    const totalItems = Number(data.meta?.totalItems ?? rawHistory.length)
    const safeLimit = Number(data.meta?.limit ?? limit) || limit
    const currentPage = Number(data.meta?.page ?? page) || page
    const totalPages = Math.max(1, Number(data.meta?.totalPages ?? Math.ceil(totalItems / safeLimit)))

    return {
      currentReputationScore: Number(data.currentReputationScore ?? 0),
      auctionEligibilityThreshold: Number(data.auctionEligibilityThreshold ?? 70),
      isAuctionEligible: Boolean(data.isAuctionEligible),
      history: rawHistory.map((item) => ({
        id: item.id,
        sourceType: item.sourceType,
        referenceId: item.referenceId,
        orderId: item.orderId ?? null,
        oldScore: Number(item.oldScore ?? 0),
        newScore: Number(item.newScore ?? 0),
        delta: Number(item.delta ?? 0),
        reason: item.reason ?? null,
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date(item.createdAt).toISOString(),
      })),
      meta: {
        page: currentPage,
        limit: safeLimit,
        totalItems,
        totalPages,
        hasNextPage: currentPage < totalPages,
        hasPrevPage: currentPage > 1,
      },
    }
  } catch (e) {
    if (isApiError(e) && e.statusCode === 404 && !isComingSoon(e)) return null
    throw e
  }
}
