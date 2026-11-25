// CỬA VÀO DUY NHẤT để gọi API. Component, page, hook chỉ import từ đây:
//
//   import { authApi, landingApi, ApiError } from '@/api'
//
// VITE_API_MODE=mock dùng dữ liệu giả trong api/mock, =real gọi Backend.
// Bản mock và bản real của mỗi module có cùng tên hàm và cùng kiểu trả về,
// nên đổi chế độ không phải sửa component.
import * as adminReal from './admin.api'
import * as aiReal from './ai.api'
import * as auctionReal from './auction.api'
import * as authReal from './auth.api'
import * as cartReal from './cart.api'
import * as chatReal from './chat.api'
import * as catalogReal from './catalog.api'
import * as landingReal from './landing.api'
import * as ordersReal from './orders.api'
import * as paymentsReal from './payments.api'
import * as sellerReal from './seller.api'
import * as sellerDashboardReal from './sellerDashboard.api'
import * as sellerInventoryReal from './sellerInventory.api'
import * as sellerOrdersReal from './sellerOrders.api'
import * as mediaReal from './media.api'
import * as sellerProductsReal from './sellerProducts.api'
import * as productImportReal from './productImport.api'
import * as sellerShopReal from './sellerShop.api'
import * as shopsReal from './shops.api'
import * as shippingReal from './shipping.api'
import * as supportReal from './support.api'
import * as disputesReal from './disputes.api'
import * as notificationReal from './notification.api'
import * as coinReal from './coin.api'
import * as flashDealReal from './flashDeal.api'
import * as sellerFlashDealReal from './sellerFlashDeal.api'
import * as reviewsReal from './reviews.api'
import * as engagementReal from './engagement.api'
import * as usersReal from './users.api'
import { isApiError, isComingSoon } from './client/errors'
import * as adminMock from './mock/admin.mock'
import * as aiMock from './mock/ai.mock'
import * as auctionMock from './mock/auction.mock'
import * as authMock from './mock/auth.mock'
import * as cartMock from './mock/cart.mock'
import * as chatMock from './mock/chat.mock'
import * as catalogMock from './mock/catalog.mock'
import * as landingMock from './mock/landing.mock'
import * as ordersMock from './mock/orders.mock'
import * as paymentsMock from './mock/payments.mock'
import * as sellerMock from './mock/seller.mock'
import * as sellerDashboardMock from './mock/sellerDashboard.mock'
import * as sellerInventoryMock from './mock/sellerInventory.mock'
import * as sellerOrdersMock from './mock/sellerOrders.mock'
import * as mediaMock from './mock/media.mock'
import * as sellerProductsMock from './mock/sellerProducts.mock'
import * as productImportMock from './mock/productImport.mock'
import * as sellerShopMock from './mock/sellerShop.mock'
import * as shopsMock from './mock/shops.mock'
import * as shippingMock from './mock/shipping.mock'
import * as supportMock from './mock/support.mock'
import * as disputesMock from './mock/disputes.mock'
import * as notificationMock from './mock/notification.mock'
import * as coinMock from './mock/coin.mock'
import * as flashDealMock from './mock/flashDeal.mock'
import * as sellerFlashDealMock from './mock/sellerFlashDeal.mock'
import * as reviewsMock from './mock/reviews.mock'
import * as engagementMock from './mock/engagement.mock'
import * as usersMock from './mock/users.mock'

export const API_MODE = import.meta.env.VITE_API_MODE === 'real' ? 'real' : 'mock'
const isReal = API_MODE === 'real'

// Chế độ real: hàm nào BE đã có thì gọi BE, chưa có thì vẫn lấy từ mock.
// Kiểu R extends Partial<M> bắt buộc hàm real phải cùng chữ ký với hàm mock.
const pick = <M extends object, R extends Partial<M>>(mock: M, real: R): M => (isReal ? { ...mock, ...real } : mock)

// Module Sprint 3 mà BE đang làm dở: chạy real nhưng BE chưa có route (404 "Cannot GET ...", isComingSoon) thì
// CHỈ KHI CHẠY DEV lấy dữ liệu mẫu từ mock, để vẫn làm và test được giao diện. Trang hiện nhãn "Sample data"
// (isSampleData). Bản build không bao giờ thay dữ liệu thật bằng dữ liệu mẫu. BE xong thì tự gọi BE, không phải sửa gì.
type SampleModule =
  | 'orders'
  | 'payments'
  | 'auctions'
  | 'seller'
  | 'sellerProducts'
  | 'sellerInventory'
  | 'ai'
const sampleModules = new Set<SampleModule>()
export const isSampleData = (module: SampleModule) => sampleModules.has(module)

// BE chưa làm tới: chưa có route (404 "Cannot GET ..."), hoặc chưa nhận tham số / trường mới
// (400 "property sellerId should not exist" vì BE bật forbidNonWhitelisted)
// (lý do nằm trong errors[] của envelope lỗi, rule "whitelistValidation")
const isBackendNotReady = (error: unknown) =>
  isComingSoon(error) ||
  (isApiError(error) && error.statusCode === 404) ||
  (isApiError(error) && error.statusCode === 400 && error.errors.some((e) => /should not exist/.test(e.message)))

function withSampleFallback<M extends object, R extends Partial<M>>(module: SampleModule, mock: M, real: R): M {
  if (!isReal) return mock
  const mockFns = mock as Record<string, unknown>
  const wrapped: Record<string, unknown> = { ...mockFns }
  for (const [name, realFn] of Object.entries(real as Record<string, unknown>)) {
    const mockFn = mockFns[name]
    if (typeof realFn !== 'function' || typeof mockFn !== 'function') continue
    wrapped[name] = async (...args: unknown[]) => {
      try {
        return await realFn(...args)
      } catch (error) {
        if (!import.meta.env.DEV || !isBackendNotReady(error)) throw error
        if (!sampleModules.has(module)) console.info(`[api] ${module}: backend route not ready, using sample data (dev only)`)
        sampleModules.add(module)
        return mockFn(...args)
      }
    }
  }
  return wrapped as M
}

// Nhiều khối trên cùng trang (thanh bên Home, tab Featured Products, mục danh mục) cùng cần cây danh mục:
// dùng chung 1 lần gọi, nhớ kết quả 10 giây. Admin thêm / sửa / xoá danh mục thì xoá bộ nhớ này ngay.
const CATEGORIES_TTL_MS = 10_000
const catalogImpl = pick(catalogMock, catalogReal)
let sharedCategories: { at: number; promise: ReturnType<typeof catalogImpl.getCategories> } | null = null
const getCategories = () => {
  if (sharedCategories && Date.now() - sharedCategories.at < CATEGORIES_TTL_MS) return sharedCategories.promise
  const promise = catalogImpl.getCategories().catch((error: unknown) => {
    sharedCategories = null
    throw error
  })
  sharedCategories = { at: Date.now(), promise }
  return promise
}
const clearCategories = <A extends unknown[], T>(fn: (...args: A) => Promise<T>) => (...args: A) => {
  sharedCategories = null
  return fn(...args)
}

// Mục Live Auctions và thanh bên Auction Filters của Home cùng cần danh sách phiên LIVE: cùng tham số thì
// dùng chung 1 lần gọi (nhớ 10 giây như danh mục). Lỗi thì không nhớ, lần sau gọi lại.
// FE-308: GET /auctions BE làm ở Sprint 3.2; tới lúc đó khi chạy dev các khối đấu giá hiện phiên mẫu
const auctionsImpl = withSampleFallback('auctions', { getAuctions: landingMock.getAuctions }, { getAuctions: landingReal.getAuctions })
const landingImpl = { ...pick(landingMock, landingReal), getAuctions: auctionsImpl.getAuctions }
const sharedAuctions = new Map<string, { at: number; promise: ReturnType<typeof landingImpl.getAuctions> }>()
const getAuctions: typeof landingImpl.getAuctions = (params = {}) => {
  const key = JSON.stringify(params)
  const hit = sharedAuctions.get(key)
  if (hit && Date.now() - hit.at < CATEGORIES_TTL_MS) return hit.promise
  const promise = landingImpl.getAuctions(params).catch((error: unknown) => {
    sharedAuctions.delete(key)
    throw error
  })
  sharedAuctions.set(key, { at: Date.now(), promise })
  return promise
}

export const auctionApi = withSampleFallback('auctions', auctionMock, auctionReal)
export const authApi = pick(authMock, authReal)
export const landingApi = { ...landingImpl, getCategories, getAuctions }
export const cartApi = pick(cartMock, cartReal)
export const catalogApi = { ...catalogImpl, getCategories }
export const usersApi = pick(usersMock, usersReal)
export const ordersApi = withSampleFallback('orders', ordersMock, ordersReal)
export const paymentsApi = withSampleFallback('payments', paymentsMock, paymentsReal)
export const sellerApi = withSampleFallback('seller', sellerMock, sellerReal)
// Thống kê tổng quan Seller Dashboard (BE-ANL-01 Duy, 1bb229d): gọi thẳng BE
export const sellerDashboardApi = pick(sellerDashboardMock, sellerDashboardReal)
// Seller Hub FE-302 (BE đã có) và FE-303 (BE chưa có: khi chạy dev hiện tồn kho mẫu)
export const sellerProductsApi = withSampleFallback('sellerProducts', sellerProductsMock, sellerProductsReal)
export const sellerInventoryApi = withSampleFallback('sellerInventory', sellerInventoryMock, sellerInventoryReal)
// Đơn của shop (demo 05/11, BE main ef5ae53)
export const sellerOrdersApi = pick(sellerOrdersMock, sellerOrdersReal)
// Tải ảnh: không lấy bản mock khi chạy real (link mẫu không lưu được lên BE)
export const mediaApi = pick(mediaMock, mediaReal)
// Kế hoạch Seller Shop (BE đã có từ ea3de23): trang shop công khai, mở shop / hồ sơ shop, nhập sản phẩm bằng CSV
export const shopsApi = pick(shopsMock, shopsReal)
export const sellerShopApi = pick(sellerShopMock, sellerShopReal)
export const productImportApi = pick(productImportMock, productImportReal)
// Demo 09/11: Support Desk, GHN (địa chỉ 2 cấp + báo giá, BE ee83576) và khiếu nại (BE e4614db / 86aa09a) BE đều đã có:
// gọi thẳng BE, lỗi 404 thật (vd DISPUTE_NOT_FOUND) không bị thay bằng dữ liệu mẫu
export const supportApi = pick(supportMock, supportReal)
export const shippingApi = pick(shippingMock, shippingReal)
export const disputesApi = pick(disputesMock, disputesReal)
// Chatbox (plan v2): chat 1-1 BE đã có (main f31bfaf) → gọi thẳng BE. Trợ lý AI BE chưa làm: dev dùng câu trả lời mẫu
export const chatApi = pick(chatMock, chatReal)
export const aiApi = withSampleFallback('ai', aiMock, aiReal)
// Thông báo trong app (BE d1223fe): gọi thẳng BE
export const notificationApi = pick(notificationMock, notificationReal)
// Ví Coin (FE-COIN-01a): dùng chung cho trang /account/coins, thanh bên tài khoản và ô "Use coins" khi thanh toán
export const coinApi = pick(coinMock, coinReal)
// Flash Deal (FE-FD-01): trang /flash-deals. Khối Flash Deals ở Home đi qua landingApi.getFlashDeals (cùng dữ liệu).
// BE chưa có route thì chế độ real báo "Coming soon" như trước, không lấy dữ liệu mẫu (sản phẩm mẫu không có trên BE)
export const flashDealApi = pick(flashDealMock, flashDealReal)
// Seller tự đăng ký SKU vào Flash Deal (kế hoạch 23/11, BE a02323f): gọi thẳng BE, lỗi 404 thật không bị thay bằng dữ liệu mẫu
export const sellerFlashDealApi = pick(sellerFlashDealMock, sellerFlashDealReal)
// Đánh giá sản phẩm & phản hồi shop (BE-REV-01, f88296c / 0adcd56) + Theo dõi shop & Wishlist (BE-ENG-01, 17b690a)
export const reviewsApi = pick(reviewsMock, reviewsReal)
export const engagementApi = pick(engagementMock, engagementReal)
const adminImpl = pick(adminMock, adminReal)
export const adminApi = {
  ...adminImpl,
  createCategory: clearCategories(adminImpl.createCategory),
  updateCategory: clearCategories(adminImpl.updateCategory),
  deleteCategory: clearCategories(adminImpl.deleteCategory),
}

// Bộ lọc tìm kiếm BE đã hỗ trợ. BE chưa lọc theo số sao (NEX-202) nên chế độ real ẩn bộ lọc này.
export const CATALOG_FILTERS = { rating: !isReal }

export { ApiError, isApiError, isComingSoon, toApiError } from './client/errors'
export { tokenStore } from './client/tokenStore'
export { ENDPOINTS } from './endpoints'
export { clearGuestCart, getGuestCartItems, takeCartMerge } from './guestCart'

export type {
  AuctionDetail,
  AuctionSettlementStatus,
  BidRecord,
  BuyerParticipationItem,
  ListAuctionsParams,
  ParticipationTab,
  PlaceBidResult,
  QueryParticipationsParams,
} from './auction.api'
