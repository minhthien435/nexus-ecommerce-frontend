// Kiểu dữ liệu dùng chung của Nexus, theo api-docs-nexus-specification.md và seed mock.
// Component, hook, API đều import kiểu từ đây: import type { Product } from '@/types'

// ---- Giá trị liệt kê (business-rules-nexus.docx) ----

/** BR-01.4: vai trò */
// Mã role đúng như bảng identity.roles của BE. Nhân viên hỗ trợ là STAFF (BE bỏ SUPPORT_STAFF từ migration MigrateSupportStaffRole)
export type Role = 'BUYER' | 'SELLER' | 'STAFF' | 'ADMIN'
/** BR-02.1: cấp uy tín theo điểm */
export type TrustLevelKey = 'VIP' | 'TRUSTED' | 'STANDARD' | 'RESTRICTED' | 'UNTRUSTED'
/** BR-03.1: trạng thái sản phẩm */
export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'OUT_OF_STOCK' | 'ARCHIVED'
/** BR-05.1: trạng thái phiên đấu giá */
export type AuctionStatus = 'SCHEDULED' | 'LIVE' | 'PAUSED' | 'ENDED' | 'SETTLED' | 'FAILED' | 'CANCELLED' | 'DRAFT'
/** LOCKED: Admin khoá tay (mở lại được); SUSPENDED: bị đình chỉ theo uy tín (BR-02) */
export type UserStatus = 'ACTIVE' | 'LOCKED' | 'SUSPENDED'
export type Gender = 'MALE' | 'FEMALE' | 'OTHER'

// ---- Envelope phản hồi của API (API doc §1.3) ----

/** Một lỗi theo field trong envelope lỗi */
export interface FieldError {
  field: string
  rule: string
  message: string
}

/** meta phân trang (API doc §1.3.B) */
export interface PaginationMeta {
  page: number
  limit: number
  totalItems: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

export interface FacetCategory {
  id: string
  name: string
  slug: string
  count: number
}

export interface ProductSearchFacets {
  categories: FacetCategory[]
}

export interface ApiEnvelope<T> {
  success: boolean
  statusCode: number
  message: string
  data: T
  facets?: ProductSearchFacets
  meta?: PaginationMeta
  errorCode?: string
  errors?: FieldError[]
}

/** Danh sách đã tách khỏi envelope: { items, meta } */
export interface Paginated<T> {
  items: T[]
  facets?: ProductSearchFacets
  meta: PaginationMeta
}

export interface PageParams {
  page?: number
  limit?: number
}

// ---- Người dùng ----

export interface User {
  id: string
  email: string
  fullName: string
  phoneNumber: string
  identityNumber: string | null
  gender: Gender | null
  dateOfBirth: string | null
  address: string | null
  avatarUrl: string | null
  roles: Role[]
  status: UserStatus
  reputationScore: number
  trustLevel: TrustLevelKey
  /** FE-REP-01: cờ đã nhận thưởng +15 uy tín khi hoàn tất hồ sơ cá nhân (BE /auth/me & /users/profile) */
  profileCompletionRewarded?: boolean
  /** BE ca5d07b: ngôn ngữ lưu trong tài khoản (GET /auth/me, /users/profile); null = người dùng chưa chọn */
  preferredLanguage: 'vi' | 'en' | null
  createdAt: string
}

/** User rút gọn trả về khi đăng nhập (API doc §3.1) */
export type LoginUser = Pick<User, 'id' | 'email' | 'fullName' | 'roles' | 'status'>

// ---- Tài khoản: hồ sơ, mật khẩu, sổ địa chỉ (API doc §3.2, FE-209) ----

/** PATCH /users/profile. BE gọi số điện thoại là `phone` */
export interface UpdateProfileBody {
  fullName?: string
  phone?: string | null
  avatarUrl?: string | null
  /** BE chỉ nhận 'vi' | 'en'; gửi null bị 400 */
  preferredLanguage?: 'vi' | 'en'
}

export interface ChangePasswordBody {
  currentPassword: string
  newPassword: string
}

/** Địa chỉ nhận hàng. Mã tỉnh / quận / phường theo Tổng cục Thống kê (dùng cho GHN / GHTK ở Sprint 4) */
/**
 * legacy: địa chỉ cũ 3 cấp (Tỉnh → Quận → Phường, mã hành chính GSO hoặc mã GHN cũ). Vẫn đọc được nhưng KHÔNG dùng để
 * checkout / giao GHN được nữa, phải chọn lại. ghn_v3: địa chỉ mới 2 cấp của GHN (Tỉnh → Phường, sau sáp nhập), BE ee83576
 */
export type AddressScheme = 'legacy' | 'ghn_v3'

export interface Address {
  id: string
  addressScheme: AddressScheme
  recipientName: string
  recipientPhone: string
  /** ghn_v3: mã tỉnh GHN mới ("1000001"); legacy: mã cũ */
  provinceCode: string
  /** Chỉ địa chỉ legacy có; ghn_v3 là null */
  districtCode: string | null
  wardCode: string
  /** Tên do BE lưu sẵn cho địa chỉ ghn_v3 (legacy là null, FE tự ghép tên từ mã) */
  provinceName: string | null
  wardName: string | null
  /** Số nhà, tên đường */
  addressLine: string
  isDefault: boolean
}

/**
 * POST / PATCH /users/addresses (CreateAddressDto). Địa chỉ mới gửi addressScheme "ghn_v3" + provinceCode + wardCode, không có
 * districtCode. Nâng địa chỉ cũ lên ghn_v3 phải gửi lại cả tỉnh lẫn phường
 */
export interface AddressBody {
  addressScheme?: AddressScheme
  recipientName: string
  recipientPhone: string
  provinceCode: string
  districtCode?: string
  wardCode: string
  addressLine: string
  isDefault: boolean
}

// ---- Admin (FE-215, FE-216) ----

/** Người dùng trong màn Admin (GET /admin/users) */
export interface AdminUser {
  id: string
  email: string
  phone: string | null
  fullName: string
  identityNumber: string | null
  gender: string | null
  address: string | null
  dateOfBirth: string | null
  status: UserStatus
  roles: Role[]
  createdAt: string
  updatedAt: string
}

export type AdminUserSort = 'fullName' | 'email' | 'createdAt' | 'status'

export interface AdminUserQuery extends PageParams {
  /** Tìm theo tên, email, số điện thoại */
  search?: string
  status?: UserStatus
  role?: Role
  sortBy?: AdminUserSort
  sortOrder?: 'ASC' | 'DESC'
}

/** POST /admin/categories, PATCH /admin/categories/:id */
export interface CategoryBody {
  name: string
  /** Tên tiếng Việt (không bắt buộc, tối đa 255 ký tự; để trống / null thì BE lưu null) */
  nameVi?: string | null
  slug?: string
  parentId?: string | null
  sortOrder?: number
  isActive?: boolean
}

// ---- Catalog ----

/** Người bán rút gọn gắn trong sản phẩm, phiên đấu giá */
export interface SellerSummary {
  id: string
  shopName: string
  trustLevel: TrustLevelKey
  reputationScore: number
  shopSlug?: string | null
}

/** Shop uy tín ở Home (GET /catalog/shops/trusted, BE-TS-01). Chưa có dữ liệu thì positiveRate / responseRate = null */
export interface Seller extends SellerSummary {
  initials: string
  avatarUrl: string | null
  positiveRate: number | null
  rating: number
  reviewCount: number
  responseRate: string | null
  location: string
  badge: string
  isTrusted: boolean
}

export interface Product {
  id: string
  slug: string
  name: string
  brand?: string | null
  imageUrl: string
  /** Loại tiền của giá (BE: theo SKU). Không có = VND */
  currency?: string
  price: number
  originalPrice: number | null
  discountPercent: number
  rating: number
  reviewCount: number
  soldCount: number
  availableQuantity: number
  freeShipping: boolean
  categoryId: string
  category?: {
    id: string
    name: string
    slug: string
  } | null
  /** SKU rẻ nhất còn hàng (BE trả trong danh sách): nút Add to cart trên thẻ dùng luôn, khỏi tải chi tiết */
  defaultSkuId?: string | null
  seller: SellerSummary
  isFeatured: boolean
  /** Được đem ra đấu giá (catalog.products.is_auction_eligible); FE-307 chỉ cho chọn sản phẩm có cờ này */
  isAuctionEligible?: boolean
  isDeal: boolean
  isNew: boolean
  /** Phần trăm đã bán của flash deal (thanh tiến độ) */
  dealSoldPercent: number | null
  status: ProductStatus
  createdAt: string
}

export interface Category {
  id: string
  name: string
  /**
   * Tên tiếng Việt do admin nhập (BE c630a0e: cột name_vi, null khi chưa nhập). Không có trong
   * facets của tìm kiếm / category của sản phẩm: các chỗ đó tra theo id trong cây danh mục.
   */
  nameVi?: string | null
  slug: string
  /** Tên icon Material Symbols */
  icon?: string
  productCount?: number
  children?: Category[]
  /** Chỉ có trong màn Admin (GET /admin/categories): false = đang ẩn với người mua */
  isActive?: boolean
  sortOrder?: number
}

/** Danh mục BE trả về sau khi thêm (201) / sửa (200): có parentId để FE đặt đúng chỗ trong cây mà không GET lại */
export type SavedCategory = Category & { parentId: string | null }

/** Sắp xếp kết quả tìm kiếm (NEX-202 AC-3). Bỏ trống = mặc định của BE (độ liên quan) */
export type ProductSort = 'newest' | 'price_asc' | 'price_desc'

/** Tham số GET /catalog/products (API doc §4.1, NEX-202) */
export interface SearchProductsParams extends PageParams {
  keyword?: string
  /** Lọc cả danh mục con */
  categoryId?: string
  minPrice?: number
  maxPrice?: number
  brand?: string
  /** Số sao tối thiểu, ví dụ 4 = từ 4 sao trở lên */
  rating?: number
  sort?: ProductSort
  /** Sản phẩm của 1 người bán (biên bản FE-BE 23/10, điểm 9) */
  sellerId?: string
}

/** Biến thể SKU (NEX-203). attributes ví dụ { color: 'Silver', storage: '256GB' } */
export interface ProductSku {
  id: string
  skuCode: string
  attributes: Record<string, string>
  price: number
  originalPrice: number | null
  availableQuantity: number
  weightGrams?: number
  currency?: string
  /** Ảnh riêng của biến thể (nếu có), chọn biến thể thì đổi ảnh chính */
  imageUrl?: string | null
  /** Flash Deal đang chạy cho SKU này (BE-FD-02). Giá bán thường vẫn là `price` */
  activeFlashDeal?: SkuFlashDeal | null
}

export interface ProductSpec {
  label: string
  value: string
}

/** GET /catalog/products/:slug: thông tin đầy đủ, ảnh (tối đa 5) và các SKU còn bán */
export interface ProductDetail extends Product {
  /** Shop bán sản phẩm (BE 31ccbd3). null khi sản phẩm chưa gắn shop hoặc shop không còn ACTIVE */
  shopId: string | null
  /** Dùng cho link trang shop: ROUTES.shop(shopSlug) */
  shopSlug: string | null
  description: string | null
  images: string[]
  specs: ProductSpec[]
  skus: ProductSku[]
}

// ---- Đấu giá ----

export interface AuctionProduct {
  name: string
  slug: string
  imageUrl: string
  categoryId: string
}

export interface Auction {
  id: string
  /** Canonical UUID của phiên đấu giá (BE 51ed6a3) dùng cho Socket.IO /auction room */
  auctionId?: string
  code?: string | null
  status: AuctionStatus
  product: AuctionProduct
  seller: SellerSummary
  startPrice: number
  currentPrice: number
  bidStep: number
  minNextBid: number
  bidCount: number
  bidderCount: number
  /** Tên người dẫn đầu đã che, ví dụ "T***n" */
  highestBidderId?: string | null
  /** Tên người dẫn đầu đã che, ví dụ "T***n" */
  highestBidderMasked: string | null
  isSpotlight: boolean
  /** ISO time, null nếu phiên đã bắt đầu */
  startTime: string | null
  endTime: string
}

// ---- Landing / Home ----

// ---- Flash Deal (FE-FD-01; contract theo kế hoạch Flash Deal bản 2, BE-FD-02 Khoa) ----

export type FlashDealCampaignStatus = 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'ENDED' | 'CANCELLED'

/** 1 đợt (khung giờ) Flash Sale: GET /flash-deals/campaigns trả các đợt đang chạy + sắp diễn ra trong 24h */
export interface FlashDealCampaign {
  id: string
  title: string
  slug: string
  status: FlashDealCampaignStatus
  startsAt: string
  endsAt: string
}

/**
 * 1 sản phẩm trong GET /flash-deals/active. Chỉ có field BE gửi (không có rating, seller…), nên dùng FlashDealCard
 * chứ không dùng ProductCard. price = giá Flash, availableQuantity = min(suất còn lại, tồn kho thật)
 */
export interface FlashDealItem {
  id: string
  slug: string
  name: string
  /** Sản phẩm chưa có ảnh thì null (BE LEFT JOIN ảnh chính) */
  imageUrl: string | null
  currency?: string
  price: number
  originalPrice: number | null
  discountPercent: number
  availableQuantity: number
  /** 0..100 = đã bán / suất */
  dealSoldPercent: number
  isDeal: boolean
  defaultSkuId: string | null
  flashDealItemId: string
  maxPerBuyer: number
}

/** GET /flash-deals/active: không có đợt nào đang chạy thì items rỗng, endTime và campaign là null */
export interface FlashDeals extends Paginated<FlashDealItem> {
  /** Giờ kết thúc chung của đợt đang chạy */
  endTime: string | null
  campaign: FlashDealCampaign | null
}

/** GET /flash-deals/active: limit 1..24 (mặc định 4); campaignId = deal của 1 đợt đang chạy (tab ở /flash-deals) */
export interface FlashDealQuery extends PageParams {
  categoryId?: string
  campaignId?: string
}

/** Flash Deal đang áp cho 1 SKU (GET /catalog/products/:slug, mỗi SKU): SKU không trong đợt nào thì không có / null */
export interface SkuFlashDeal {
  flashDealItemId: string
  campaignId: string
  flashPrice: number
  originalPrice: number
  remainingQuota: number
  soldPercent: number
  maxPerBuyer: number
  endsAt: string
}

export interface PlatformStats {
  verifiedSellers: number
  dailyLiveAuctions: number
  escrowProtectedPercent: number
  provincesDelivered: number
}

// ---- Auth (API doc §3.1 + luồng quên mật khẩu đề xuất) ----

export interface RegisterBody {
  email: string
  password: string
  confirmPassword?: string
  fullName: string
  phoneNumber: string
  identityNumber?: string | null
  gender?: Gender | null
  dateOfBirth?: string | null
  address?: string | null
}

export type RegisterResult = Pick<User, 'id' | 'email' | 'fullName' | 'roles'>

export interface LoginBody {
  email: string
  password: string
  /** Mã token xác thực từ reCAPTCHA v2 */
  captchaToken?: string
  /** Ghi nhớ đăng nhập (mặc định true) */
  rememberMe?: boolean
  /** Giỏ của khách gửi kèm để BE gộp vào giỏ tài khoản (NEX-204 AC-3). auth.api tự thêm, form không cần truyền */
  guestCartItems?: GuestCartItem[]
}

export interface LoginResult {
  accessToken: string
  expiresIn: number
  user: LoginUser
  /** Chỉ có khi đăng nhập kèm guestCartItems */
  cartMerge?: CartMergeResult
}

/** Kết quả BE gộp giỏ của khách khi đăng nhập (auth.controller + commerce/cart-merge.api) */
export interface CartMergeResult {
  /** forbidden: tài khoản không có quyền giỏ hàng (ví dụ Admin); failed: lỗi phía BE, chưa gộp */
  status: 'merged' | 'partial' | 'skipped' | 'forbidden' | 'failed'
  accepted: { skuId: string; quantityAdded: number; quantity: number }[]
  skipped: { skuId: string; reason: 'SKU_NOT_FOUND' | 'SKU_UNAVAILABLE' | 'CART_QUANTITY_OVERFLOW' | 'INSUFFICIENT_STOCK' }[]
}

export interface RefreshResult {
  accessToken: string
  expiresIn: number
}

export interface ForgotPasswordBody {
  email: string
}

export interface ForgotPasswordResult {
  email: string
  expiresIn: number
  /** Chỉ có ở chế độ mock: mã OTP để test vì không gửi email thật */
  devOtp?: string
}

export interface VerifyOtpBody {
  email: string
  otp: string
}

export interface ResetPasswordBody {
  resetToken: string
  newPassword: string
  confirmPassword?: string
}

/** Dữ liệu kèm lỗi ACCOUNT_TEMPORARILY_LOCKED */
export interface AccountLockedData {
  lockedUntil: string | null
  remainingSeconds: number
}

// ---- Cart (API doc §4.2) ----

export interface CartItem {
  id?: string
  shopName?: string
  skuId: string
  productName: string
  productSlug?: string
  sku: string
  quantity: number
  unitPrice: number
  subtotal: number
  imageUrl: string
  /** Khối lượng 1 món (gram) để tính cước GHN ở Checkout (mặc định 500g nếu chưa có) */
  weightGrams?: number
  /** Đánh dấu khi kho hàng hết hoặc không đủ số lượng (FE-208 tiêu chí 2) */
  isOutOfStock?: boolean
  /** Đánh dấu khi giá sản phẩm thay đổi so với thời điểm thêm vào giỏ (FE-208 tiêu chí 2) */
  isPriceChanged?: boolean
  previousPrice?: number
  /** Đang bị giữ cho 1 đơn chờ thanh toán: không sửa / xoá / checkout lại được cho tới khi đơn được trả hoặc huỷ */
  isReserved?: boolean
  reservedOrderId?: string | null
  reservationExpiresAt?: string | null
  /** Thông tin Flash Deal đang áp cho dòng giỏ (BE-FD-04, FE-FD-02) */
  flashDeal?: CartItemFlashDeal | null
  flashDealWarningCode?: string | null
  flashDealWarning?: string | null
}

export interface Cart {
  cartId: string
  items: CartItem[]
  /** Sum of all item quantities (what the header badge shows) */
  totalItems: number
  grandTotal: number
}

/** Display info kept with a guest cart line, because a guest cart lives in the browser and cannot ask the server */
export type CartItemSnapshot = Pick<CartItem, 'productName' | 'sku' | 'unitPrice' | 'imageUrl'>

export interface AddToCartBody {
  skuId: string
  quantity: number
  /** Only used for the guest cart; never sent to the server */
  snapshot?: CartItemSnapshot
}

export interface UpdateCartItemBody {
  skuId: string
  /** 0 = xoá món khỏi giỏ */
  quantity: number
}

/** Line of a guest cart sent to the backend to be merged after login (NEX-204 AC-3) */
export interface GuestCartItem {
  skuId: string
  quantity: number
}

// ---- Đơn hàng (Sprint 3.1: NEX-301.1 checkout, NEX-301.2 máy trạng thái, NEX-302 thanh toán PayOS) ----

/** Máy trạng thái đơn hàng (BR-04): PENDING_PAYMENT → PAID → PROCESSING → SHIPPED → DELIVERED; chưa trả thì huỷ được */
/**
 * Đủ 10 trạng thái của BE (order.entity.ts). COMPLETED: hết hạn khiếu nại, tiền về shop. PAYMENT_FAILED: thanh toán lỗi.
 * REFUND_REQUESTED / REFUNDED: đơn bị huỷ sau khi đã trả tiền, Support đang / đã hoàn tiền
 */
export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'PAYMENT_FAILED'
  | 'CANCELLED'
  | 'REFUND_REQUESTED'
  | 'REFUNDED'
/** Cách trả khi đặt hàng: BE chỉ nhận PAYOS hoặc COD (CreateCheckoutDto) */
export type PaymentMethod = 'PAYOS' | 'COD'
/** Cách trả của 1 đơn đã có: đơn đặt trước khi BE đổi sang PayOS vẫn lưu STRIPE */
export type OrderPaymentMethod = PaymentMethod | 'STRIPE'

/** Món trong đơn: tên, biến thể, giá là bản chụp lúc mua (không đổi khi sản phẩm bị sửa sau này) */
export interface OrderItem {
  id: string
  skuId: string
  productName: string
  /** "Black / 128GB"; rỗng nếu chỉ có biến thể mặc định */
  variant: string
  imageUrl: string
  unitPrice: number
  quantity: number
  lineTotal: number
  /** BE-REV-01: id đánh giá của món này trong GET /commerce/orders/:id (null khi chưa đánh giá) */
  reviewId?: string | null
}

/** Một dòng trong commerce.order_status_history */
export interface OrderStatusChange {
  status: OrderStatus
  previousStatus: OrderStatus | null
  reason: string | null
  changedAt: string
}

/** Địa chỉ giao hàng chụp lại lúc đặt (commerce.orders.shipping_address JSONB) */
export interface OrderShippingAddress {
  /** Có ở đơn đặt bằng địa chỉ ghn_v3 (BE lưu tên lúc đặt); đơn cũ không có thì ghép tên từ mã */
  provinceName?: string | null
  wardName?: string | null
  recipientName: string
  recipientPhone: string
  /** Số nhà, tên đường (BE chưa ghép sẵn tên phường / quận / tỉnh) */
  fullAddress: string
  /** Mã hành chính (giống sổ địa chỉ) để ghép tên bằng api/locations */
  provinceCode?: string | null
  districtCode?: string | null
  wardCode?: string | null
}

/** Thông tin hoàn tiền của đơn hàng trả về trong GET /commerce/orders/:id (null nếu đơn chưa có yêu cầu hoàn tiền) */
export interface BuyerOrderRefund {
  refundCode: string
  status: OrderRefundStatus
  amount: number
  currency: string
  buyerBankName: string | null
  buyerAccountNumber: string | null
  buyerAccountHolderName: string | null
  bankReferenceCode: string | null
  processedAt: string | null
}

export interface Order {
  id: string
  orderCode: string
  sellerId: string
  shopId?: string | null
  shopSlug?: string | null
  /** BE chưa trả tên shop thì rỗng */
  shopName: string
  status: OrderStatus
  paymentMethod: OrderPaymentMethod | null
  /** Có thể rỗng (response checkout chỉ trả itemsCount); xem đủ món ở GET /commerce/orders/:id */
  items: OrderItem[]
  itemsCount: number
  subtotal: number
  shippingFee: number
  totalAmount: number
  currency?: string
  /** FE-COIN-01b: nguồn đơn (CART / AUCTION), giảm giá Coin và số tiền cần thanh toán */
  source?: 'CART' | 'AUCTION'
  auctionId?: string | null
  discountAmount?: number
  coinDiscountAmount?: number
  payableAmount?: number
  shippingAddress: OrderShippingAddress | null
  /** Đơn vị vận chuyển và mã vận đơn seller nhập khi giao (BE 8a53c4a); null khi chưa giao */
  carrierName: string | null
  trackingCode: string | null
  /** Hết hạn giữ hàng 15 phút (chỉ có khi đang PENDING_PAYMENT) */
  holdExpiresAt: string | null
  createdAt: string
  updatedAt?: string
  /** Lịch sử trạng thái, cũ trước mới sau. Danh sách đơn có thể không kèm (mảng rỗng) */
  history: OrderStatusChange[]
  /** Yêu cầu hoàn tiền của đơn (chỉ kèm trong GET /commerce/orders/:id; null nếu chưa có) */
  refund?: BuyerOrderRefund | null
}

export interface OrderQuery extends PageParams {
  status?: OrderStatus
}

/** POST /commerce/orders/checkout (NEX-301.1, chốt ở biên bản FE-BE 23/10) */
export interface ExpectedFlashDeal {
  cartItemId: string
  flashDealItemId: string
  expectedUnitPrice: string
}

export interface CheckoutBody {
  /** id dòng trong giỏ (cart items[].id), không phải skuId. Bỏ trống thì BE checkout cả giỏ */
  selectedCartItemIds: string[]
  addressId: string
  paymentMethod: PaymentMethod
  /** FE-COIN-01b: số Nexus Coin dùng để giảm giá đơn hàng PayOS */
  useCoins?: number
  /** FE-FD-02 / BE-FD-04: giá Flash kỳ vọng để BE chặn fallback ngầm sang giá thường khi deal đổi */
  expectedFlashDeals?: ExpectedFlashDeal[]
}

/** State mà trang Giỏ hàng truyền sang /checkout: id các dòng đã tick (cart items[].id) */
export interface CheckoutLocationState {
  selectedItemIds: string[]
}

// ---- Seller: tạo phiên đấu giá (Sprint 3.2: NEX-303.1, FE-307) ----

/** POST /auctions (Sprint 3.2, BE 51ed6a3) */
export interface CreateAuctionBody {
  skuId: string
  startPrice: number
  reservePrice: number
  bidIncrement: number
  /** ISO time */
  startsAt: string
  endsAt: string
}

/**
 * PATCH /auctions/:idOrCode (UpdateAuctionDto, Seller chủ phiên): chỉ khi phiên chưa bắt đầu. Field nào không gửi thì
 * BE giữ nguyên. Giá sàn phải ≥ giá khởi điểm; thời lượng 60 phút – 168 giờ; giờ bắt đầu phải ở tương lai
 */
export type UpdateAuctionBody = Partial<Omit<CreateAuctionBody, 'skuId'>>

export interface CreatedAuction {
  id: string
  skuId?: string
  productId?: string
  status: AuctionStatus
  startPrice: number
  reservePrice?: number
  bidIncrement?: number
  bidStep?: number
  startsAt?: string
  endsAt?: string
  startTime?: string
  endTime?: string
}

/** 1 checkout session (tổng tiền, hạn giữ hàng 15 phút) gồm N đơn, mỗi shop 1 đơn */
export interface CheckoutResult {
  checkoutSessionId: string
  /** Trạng thái phiên, ví dụ "INITIATED" */
  status: string
  expiresAt: string | null
  paymentMethod: PaymentMethod | null
  totalAmount: number
  /** FE-COIN-01b: tiền giảm từ Coin và tổng tiền cần trả BE trả về */
  coinDiscountAmount?: number
  payableAmount?: number
  currency?: string
  orders: Order[]
}

// ---- Seller Hub: đơn của shop (NEX-FAST, BE main ef5ae53: seller-order.controller.ts) ----

/** Trạng thái Seller lọc được (SELLER_ORDER_STATUSES của BE). Không có COMPLETED; đơn COD vào thẳng PROCESSING */
export type SellerOrderStatus = 'PAID' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED'

export interface SellerOrderQuery extends PageParams {
  status?: SellerOrderStatus
}

/** 1 món trong itemsSummary của danh sách (snapshot lúc đặt) */
export interface SellerOrderLine {
  productName: string
  skuAttributes: Record<string, string> | null
  unitPrice: number
  quantity: number
  imageUrl: string | null
}

/** 1 đơn trong GET /commerce/seller/orders (toSellerOrderSummary của BE) */
export interface SellerOrderSummary {
  id: string
  /** "ORD-123456-ABCD" (orderNumber) */
  orderCode: string
  /** Không lọc theo trạng thái thì có cả đơn PENDING_PAYMENT */
  status: OrderStatus
  subtotal: number
  shippingFee: number
  totalAmount: number
  currency: string
  /** Cách trả của phiên checkout (đơn cũ có thể là STRIPE) */
  paymentMethod: OrderPaymentMethod | null
  /** Người nhận lúc đặt (snapshot địa chỉ), null khi snapshot thiếu */
  buyerName: string | null
  buyerPhone: string | null
  /** Tổng số lượng các món */
  itemCount: number
  itemsSummary: SellerOrderLine[]
  createdAt: string
}

/** Địa chỉ giao chụp lúc đặt (orders.shipping_address_snapshot), chỉ có mã phường / quận / tỉnh */
export interface SellerOrderAddress {
  /** Có ở đơn đặt bằng địa chỉ ghn_v3 (BE lưu tên lúc đặt); đơn cũ không có thì ghép tên từ mã */
  provinceName?: string | null
  wardName?: string | null
  recipientName: string
  recipientPhone: string
  addressLine: string
  provinceCode: string | null
  districtCode: string | null
  wardCode: string | null
}

export interface SellerOrderItem {
  id: string
  productId: string
  skuId: string
  productNameSnapshot: string
  skuAttributesSnapshot: Record<string, string> | null
  unitPrice: number
  quantity: number
  discountAmount: number
  lineTotal: number
  imageUrl: string | null
}

/** 1 dòng commerce.order_status_history; reason là mã của BE (xem cancelReasonText) */
export interface SellerOrderHistoryEntry {
  fromStatus: OrderStatus | null
  toStatus: OrderStatus
  reason: string | null
  createdAt: string
}

/** GET /commerce/seller/orders/:id (getSellerOrderById của BE) */
export interface SellerOrderDetail {
  id: string
  orderCode: string
  status: OrderStatus
  subtotal: number
  shippingFee: number
  discountAmount: number
  tax: number
  totalAmount: number
  currency: string
  paymentMethod: OrderPaymentMethod | null
  shippingAddress: SellerOrderAddress | null
  /** Có sau khi Ship (BE 8a53c4a); null khi chưa giao */
  trackingCode: string | null
  carrierName: string | null
  items: SellerOrderItem[]
  history: SellerOrderHistoryEntry[]
  createdAt: string
  updatedAt: string
}

/**
 * Kết quả PATCH .../confirm (PAID → PROCESSING) và .../ship (PROCESSING → SHIPPED): chỉ trạng thái mới, không kèm đơn.
 * Lịch sử mới có ở GET chi tiết. Ship lưu mã vận đơn vào đơn (BE 8a53c4a) và vẫn ghi vào lý do của lịch sử.
 */
export interface SellerOrderStatusUpdate {
  orderId: string
  status: OrderStatus
  updatedAt: string
  /** Chỉ có ở ship */
  trackingCode?: string | null
  carrierName?: string | null
  totalFee?: number
  expectedDeliveryTime?: string | null
  printUrl?: string | null
}

/** Body PATCH .../confirm (ConfirmSellerOrderDto): note tối đa 500 ký tự, thành lý do trong lịch sử */
export interface ConfirmOrderBody {
  note?: string
}

/**
 * Body PATCH .../ship (ShipSellerOrderDto, BE 8a53c4a): trackingCode và carrierName BẮT BUỘC, tối đa 100 ký tự (note 500).
 * Thiếu → 400 ORDER_SHIPPING_INVALID
 */
export interface ShipOrderBody {
  trackingCode: string
  carrierName: string
  note?: string
}

/**
 * POST /commerce/seller/orders/:id/ghn-ship (BE 19454fb, không có body): BE tạo vận đơn GHN từ địa chỉ shop → người mua,
 * lưu mã vào đơn, PROCESSING → SHIPPED. Đơn không ở PROCESSING → 409; GHN lỗi → GHN_CREATE_ORDER_FAILED / GHN_GATEWAY_TIMEOUT
 */
export interface GhnShipResult {
  orderId: string
  status: 'SHIPPED'
  trackingCode: string | null
  carrierName: string | null
  /** Cước GHN tính cho vận đơn (VND) */
  totalFee: number
  /** Ngày giao dự kiến GHN trả (ISO), có thể không có */
  expectedDeliveryTime?: string | null
  /** Link in phiếu gửi hàng (AWB), có thể không có */
  printUrl?: string | null
  updatedAt: string
}

// ---- Support Desk: đơn toàn sàn, huỷ đơn, hoàn tiền (BE main 6bf3cf2, SupportOrderService / OrderCancelService / OrderRefundService) ----

/** GET /commerce/support/orders (QuerySupportOrdersDto). q tìm trong mã đơn, SĐT người nhận, mã vận đơn */
export interface SupportOrderQuery extends PageParams {
  q?: string
  buyerEmail?: string
  status?: OrderStatus
  /** YYYY-MM-DD hoặc ISO; fromDate <= toDate */
  fromDate?: string
  toDate?: string
}

export interface SupportOrderBuyer {
  fullName: string
  email: string
  phone: string | null
  status: UserStatus
}

export interface SupportOrderShop {
  name: string
  status: ShopStatus
  logoUrl: string | null
}

/** Lần thanh toán mới nhất của đơn */
export interface SupportOrderPayment {
  provider: string
  status: string
  amount: number
  currency: string
  updatedAt: string
}

/** 1 dòng ở danh sách đơn toàn sàn (toSummary của BE). buyer / sellerShop null khi tài khoản đã bị xoá */
export interface SupportOrderSummary {
  id: string
  /** Mã đơn hiện cho người dùng (ORD-xxxxxx-XXXX) */
  orderNumber: string
  buyerId: string
  buyer: SupportOrderBuyer | null
  sellerId: string
  sellerShop: SupportOrderShop | null
  status: OrderStatus
  total: number
  currency: string
  payment: SupportOrderPayment | null
  trackingCode: string | null
  carrierName: string | null
  recipientName: string | null
  recipientPhone: string | null
  createdAt: string
}

export interface SupportOrderItem {
  id: string
  productId: string
  skuId: string
  productName: string
  skuAttributes: Record<string, string> | null
  unitPrice: number
  quantity: number
  discountAmount: number
  lineTotal: number
}

export interface SupportOrderHistoryEntry {
  fromStatus: OrderStatus | null
  toStatus: OrderStatus
  reason: string | null
  /** id người đổi trạng thái (null: hệ thống) */
  changedBy: string | null
  createdAt: string
}

/** GET /commerce/support/orders/:id */
export interface SupportOrderDetail extends SupportOrderSummary {
  subtotal: number
  discountAmount: number
  shippingFee: number
  tax: number
  paymentMethod: OrderPaymentMethod | null
  /** Bản chụp địa chỉ lúc đặt hàng */
  shippingAddress: SellerOrderAddress | null
  items: SupportOrderItem[]
  statusHistory: SupportOrderHistoryEntry[]
  updatedAt: string
}

/**
 * POST /commerce/support/orders/:id/cancel (ForceCancelOrderDto). Chỉ huỷ được đơn PENDING_PAYMENT / PAID / PROCESSING
 * (khác → 409 CANNOT_CANCEL_ORDER_IN_STATUS). BE nhả hàng về kho; đơn đã trả tiền thì tự tạo yêu cầu hoàn tiền.
 * Gửi lại cùng idempotencyKey + cùng lý do → trả kết quả cũ; khác lý do → 409 IDEMPOTENCY_KEY_REUSED
 */
export interface SupportCancelBody {
  /** 1–1000 ký tự */
  reason: string
  /** 1–100 ký tự, mỗi lần bấm Huỷ 1 key */
  idempotencyKey: string
}

export interface SupportCancelResult {
  orderId: string
  status: 'CANCELLED'
  previousStatus: OrderStatus
  reason: string
  idempotencyKey: string
  /** Yêu cầu hoàn tiền BE vừa tạo (đơn đã trả tiền), null nếu chưa trả */
  refund: { id: string; status: OrderRefundStatus } | null
  cancelledAt: string
}

/** POST /commerce/support/orders/:id/mark-delivered (MarkOrderDeliveredDto): Support xác nhận đã giao khi GHN không báo về. Chỉ đơn SHIPPED */
export interface MarkDeliveredBody {
  /** 5–500 ký tự, ghi vào lịch sử đơn + audit log */
  reason: string
}

export interface MarkDeliveredResult {
  orderId: string
  orderNumber: string
  status: 'DELIVERED'
  deliveredAt: string
  updatedAt: string
}

/** POST /commerce/orders/:id/complete: người mua xác nhận đã nhận hàng → COMPLETED (đơn DELIVERED, chưa khiếu nại). Sau đó không khiếu nại được nữa */
export interface CompleteOrderResult {
  orderId: string
  orderNumber: string
  status: 'COMPLETED'
  updatedAt: string
}

/** REQUESTED → PROCESSING → COMPLETED (đã chuyển khoản, đơn thành REFUNDED); REQUESTED / PROCESSING → REJECTED */
export type OrderRefundStatus = 'REQUESTED' | 'PROCESSING' | 'COMPLETED' | 'REJECTED'

/** 1 yêu cầu hoàn tiền: bản ghi commerce.order_refunds; danh sách GET /commerce/support/refunds kèm mã đơn + tên người mua */
export interface OrderRefund {
  id: string
  orderId: string
  /** Chỉ có ở danh sách; null khi không tìm thấy đơn */
  orderNumber?: string | null
  buyerName?: string | null
  /** Chỉ có ở danh sách (BE 86aa09a): DISPUTE = khiếu nại được chấp thuận (không reject được), CANCELLATION = đơn bị huỷ */
  source?: 'DISPUTE' | 'CANCELLATION'
  disputeId?: string | null
  paymentId: string
  /** Mã hoàn tiền hiện cho người dùng */
  refundCode: string
  amount: number
  currency: string
  reason: string
  status: OrderRefundStatus
  /** Cổng đã thu tiền (PAYOS…) */
  paymentCarrier: string
  originalTransactionRef: string | null
  /** Mã giao dịch ngân hàng khi Support xác nhận đã chuyển */
  bankReferenceCode: string | null
  idempotencyKey: string
  requestedBy: string
  processedBy: string | null
  processedAt: string | null
  /** Ghi chú khi chuyển khoản, hoặc lý do từ chối */
  notes: string | null
  /** Tài khoản nhận hoàn tiền người mua nhập (BE 9dfb9e3); null khi người mua chưa nhập */
  buyerBankName: string | null
  buyerAccountNumber: string | null
  /** BE lưu chữ in hoa */
  buyerAccountHolderName: string | null
  createdAt: string
  updatedAt: string
}

/** PATCH /commerce/orders/:id/refund-account: người mua nhập tài khoản nhận hoàn tiền (refund REQUESTED / PROCESSING) */
export interface RefundAccountBody {
  /** 2–100 ký tự */
  bankName: string
  /** 6–50 ký tự */
  accountNumber: string
  /** 2–150 ký tự, BE tự đổi sang chữ in hoa */
  accountHolderName: string
}

export interface RefundAccountResult {
  refundId: string
  orderId: string
  refundCode: string
  status: OrderRefundStatus
  amount: number
  currency: string
  buyerBankName: string
  buyerAccountNumber: string
  buyerAccountHolderName: string
  updatedAt: string
}

export interface OrderRefundQuery extends PageParams {
  status?: OrderRefundStatus
}

/** POST /commerce/support/refunds/:id/confirm-transferred. Mã giao dịch đã dùng cho yêu cầu khác → 409 REFUND_BANK_REFERENCE_EXISTS */
export interface ConfirmRefundBody {
  bankReferenceCode: string
  notes?: string
}

/** POST /commerce/support/refunds/:id/reject */
export interface RejectRefundBody {
  reason: string
}

// ---- GHN: địa chỉ + phí ship (Hoàng, BE nhánh codex/dev3-ghn-checkout 703ca15, CHƯA merge vào main) ----

/**
 * 1 tỉnh / quận / phường của GHN (ShippingLocationsService): cùng dạng ở cả 3 cấp. code là mã của GHN dạng chuỗi
 * (ProvinceID "202", DistrictID "1452", WardCode "21012"), KHÁC mã hành chính GSO trong public/data/vn-locations.json.
 * Checkout gửi mã GHN này trong shippingAddress.districtCode / wardCode
 */
export interface ShippingLocation {
  code: string
  name: string
}

/** POST /commerce/orders/shipping-quote: báo giá ship GHN cho các món đang chọn, giao tới 1 địa chỉ ghn_v3 đã lưu (BE ee83576) */
export interface ShippingQuoteBody {
  addressId: string
  selectedCartItemIds: string[]
}

/** Mỗi shop là 1 kiện riêng: tổng phí = cộng phí các shop. Cân nặng BE tự tính từ sản phẩm */
export interface ShippingQuote {
  currency: string
  totalFee: number
  sellers: { sellerId: string; weightGrams: number; fee: number }[]
}

/** POST /fulfillment/shipping/calculate-fee (CalculateShippingFeeDto, địa chỉ 3 cấp cũ): weightInGrams nguyên dương, tối đa 5.000.000 */
export interface ShippingFeeBody {
  toDistrictId: number
  toWardCode: string
  weightInGrams: number
}

/** Cước GHN cho 1 kiện. Chỉ để hiển thị: BE tính lại phí khi checkout (mỗi shop 1 kiện) */
export interface ShippingFeeQuote {
  fee: number
  currency: string
  weightGrams: number
  /** 2: hàng thường (dưới 20kg), 5: hàng nặng */
  serviceTypeId: number
  /** Ngày giao dự kiến (ISO), có thể không có */
  expectedDeliveryTime: string | null
}

// ---- Khiếu nại trong 72 giờ sau khi giao (Duy, BE e4614db: OrderDisputeService) ----

export type DisputeReason = 'DAMAGED' | 'WRONG_ITEM' | 'COUNTERFEIT' | 'MISSING_PARTS' | 'NOT_AS_DESCRIBED' | 'OTHER'
/** PENDING_STAFF_REVIEW: chờ Support. ACCEPTED_REFUND: hoàn tiền người mua. REJECTED_PAY_SELLER: bác bỏ, trả tiền cho shop */
export type DisputeStatus = 'PENDING_STAFF_REVIEW' | 'ACCEPTED_REFUND' | 'REJECTED_PAY_SELLER'
export type DisputeDecision = Exclude<DisputeStatus, 'PENDING_STAFF_REVIEW'>

/** POST /commerce/orders/:id/disputes trả về (CreatedDisputeResponse). Mỗi đơn chỉ 1 lần */
export interface CreatedDispute {
  id: string
  orderId: string
  orderNumber: string
  buyerId: string
  sellerId: string
  reasonCategory: DisputeReason
  evidenceDescription: string
  evidenceImages: string[]
  status: DisputeStatus
  createdAt: string
  updatedAt: string
}

/** GET /commerce/orders/:id/dispute (BE 86aa09a): người mua xem khiếu nại của chính đơn mình */
export interface BuyerOrderDispute {
  id: string
  orderId: string
  orderNumber: string
  status: DisputeStatus
  reasonCategory: DisputeReason
  evidenceDescription: string
  evidenceImages: string[]
  staffDecisionNote: string | null
  resolvedAt: string | null
  createdAt: string
  updatedAt: string
}

/** 1 dòng ở GET /commerce/support/disputes (SupportDisputeItem). buyer / sellerShop / order null khi đã bị xoá */
export interface OrderDispute extends Omit<CreatedDispute, 'orderNumber'> {
  orderNumber: string | null
  buyer: SupportOrderBuyer | null
  sellerShop: SupportOrderShop | null
  order: { status: OrderStatus; total: number; currency: string } | null
  staffDecisionNote: string | null
  resolvedBy: string | null
  resolvedAt: string | null
}

/**
 * POST /commerce/orders/:id/disputes (CreateOrderDisputeDto): chỉ đơn DELIVERED của chính người mua, trong 72 giờ.
 * Mô tả 5–2000 ký tự, tối đa 5 link ảnh https. Lỗi: 409 DISPUTE_ALREADY_EXISTS / DISPUTE_WINDOW_EXPIRED / ORDER_STATUS_INVALID
 */
export interface CreateDisputeBody {
  reasonCategory: DisputeReason
  evidenceDescription: string
  evidenceImages?: string[]
}

/** GET /commerce/support/disputes. q tìm theo mã đơn */
export interface DisputeQuery extends PageParams {
  q?: string
  status?: DisputeStatus
  reasonCategory?: DisputeReason
  buyerEmail?: string
  /** YYYY-MM-DD hoặc ISO */
  fromDate?: string
  toDate?: string
}

/** PATCH /commerce/support/disputes/:id/resolve (ResolveOrderDisputeDto): ghi chú 5–2000 ký tự. Đã xử lý → 409 DISPUTE_ALREADY_RESOLVED */
export interface ResolveDisputeBody {
  decision: DisputeDecision
  staffDecisionNote: string
}

/** Kết quả resolve (ResolveDisputeResponse). Chấp thuận thì BE tạo yêu cầu hoàn tiền (refundId / refundStatus) */
export interface ResolveDisputeResult {
  id: string
  orderId: string
  orderNumber: string
  status: DisputeDecision
  staffDecisionNote: string
  resolvedBy: string
  resolvedAt: string
  refundId?: string
  refundStatus?: OrderRefundStatus
}

// ---- Seller Hub: sản phẩm (FE-302, BE /catalog/seller/products của NEX-203) ----

/** DRAFT: mới tạo, người mua chưa thấy. ACTIVE: đang bán. HIDDEN: Seller tạm ẩn */
export type SellerProductStatus = 'DRAFT' | 'ACTIVE' | 'HIDDEN'

export interface SellerProductImage {
  url: string
  sortOrder: number
  isPrimary: boolean
}

/** Biến thể. Mã SKU do BE tự sinh; giá gốc (nếu có) phải >= giá bán */
export interface SellerSku {
  id: string
  skuCode: string
  /** Ví dụ { color: 'Black', size: 'L' }; sản phẩm 1 biến thể thường là { variant: 'default' } */
  attributes: Record<string, string>
  price: number
  originalPrice: number | null
  weightGrams: number
  lengthCm: number
  widthCm: number
  heightCm: number
  isActive: boolean
}

export interface SellerProduct {
  id: string
  name: string
  slug: string
  description: string | null
  brand: string | null
  status: SellerProductStatus
  isAuctionEligible: boolean
  categoryId: string
  categoryName: string
  /** Theo sortOrder, ảnh chính ở đầu */
  images: SellerProductImage[]
  skus: SellerSku[]
  /**
   * Thông số tự do của sản phẩm (JSON). Trang đấu giá đọc `model3dUrl` (file .glb) và `spinImages` (ảnh xoay 360°)
   * ở đây (BE 51ed6a3, media360). PATCH gửi attributes là BE THAY CẢ object: luôn gộp với giá trị cũ
   */
  attributes: Record<string, unknown> | null
  createdAt: string
}

export interface SellerProductQuery extends PageParams {
  status?: SellerProductStatus
  /** BE tìm theo tên hoặc slug */
  search?: string
}

export type SellerSkuBody = Omit<SellerSku, 'id' | 'skuCode' | 'originalPrice'> & { originalPrice?: number }

/** PATCH /catalog/skus/:id: originalPrice = null để bỏ giá gốc (không gửi thì BE giữ giá cũ) */
export type SellerSkuUpdateBody = Partial<Omit<SellerSkuBody, 'originalPrice'>> & { originalPrice?: number | null }

/** POST /catalog/seller/products: 1–5 ảnh (đúng 1 ảnh chính), ít nhất 1 SKU. BE luôn tạo ở DRAFT */
export interface SellerProductBody {
  categoryId: string
  name: string
  description?: string | null
  brand?: string | null
  isAuctionEligible?: boolean
  images: SellerProductImage[]
  skus: SellerSkuBody[]
}

/** PATCH /catalog/seller/products/:id: không gồm SKU (SKU sửa riêng qua /catalog/skus/:id) */
export type SellerProductUpdateBody = Partial<Omit<SellerProductBody, 'skus'>> & {
  /** Thay toàn bộ attributes của sản phẩm: gửi bản đã gộp với attributes cũ */
  attributes?: Record<string, unknown> | null
}

// ---- Seller Hub: tồn kho (FE-303), BE /fulfillment/seller/inventory (Khoa) ----

/** Tồn kho 1 SKU ở kho mặc định. available = onHand - reserved - hàng hỏng/khoá (reserved = giữ cho đơn chờ thanh toán) */
export interface InventoryItem {
  skuId: string
  skuCode: string
  productName: string
  /** Ví dụ "Black / L" */
  variant: string
  /** false: SKU đã tắt, không bán */
  isActive: boolean
  onHand: number
  reserved: number
  available: number
}

/** Số liệu 4 thẻ của cả shop: GET /fulfillment/seller/inventory/summary (BE fd748ad), tính ở kho mặc định */
export interface InventorySummary {
  totalSkus: number
  onHand: number
  reserved: number
  /** Số SKU có available <= LOW_STOCK_THRESHOLD (BE: available_qty <= 5) */
  lowStock: number
}

export interface InventoryQuery extends PageParams {
  /** Tìm theo tên sản phẩm hoặc mã SKU */
  search?: string
}

/** Số tồn mới của 1 SKU sau khi nhập hàng */
export type InventoryStock = Pick<InventoryItem, 'skuId' | 'onHand' | 'reserved' | 'available'>

/** POST nhập thêm hàng vào kho mặc định. Cùng idempotencyKey thì BE chỉ cộng 1 lần (bấm 2 lần, gửi lại sau lỗi mạng) */
export interface RestockBody {
  skuId: string
  quantity: number
  idempotencyKey: string
  /** Ghi chú lưu vào lịch sử kho (BE tối đa 500 ký tự) */
  note?: string
}

/** POST /fulfillment/seller/inventory/adjust/decrease (BE 032e993): giảm kho thủ công, không giảm quá số đang bán được */
export type DecreaseStockBody = RestockBody

/** Loại biến động trong lịch sử kho (BE InventoryLedgerType) */
export type InventoryLedgerType = 'RESTOCK' | 'MANUAL_DECREASE' | 'BULK_IMPORT_INIT' | 'ORDER_DEDUCT' | 'ORDER_CANCELLATION_RELEASE'

/** 1 dòng GET /fulfillment/seller/inventory/history (BE 032e993), đúng các field BE trả */
export interface InventoryHistoryEntry {
  id: string
  skuId: string
  skuCode: string
  productName: string
  warehouseId: string
  /** null = sự kiện hệ thống (BE ghi actorName = 'System') */
  actorId: string | null
  actorName: string
  type: InventoryLedgerType
  /** Dương = cộng kho, âm = trừ kho */
  quantityDelta: number
  quantityBefore: number
  quantityAfter: number
  reservedAfter: number
  unavailableAfter: number
  availableAfter: number
  /** 'ORDER' (referenceId = id đơn) | 'MANUAL' | 'BULK_IMPORT' | null */
  referenceType: string | null
  referenceId: string | null
  note: string | null
  idempotencyKey: string
  createdAt: string
}

/** from / to là thời điểm ISO; BE lọc created_at >= from và <= to */
export interface InventoryHistoryQuery extends PageParams {
  skuId?: string
  type?: InventoryLedgerType
  from?: string
  to?: string
}

// ---- Seller Shop: mở shop, trang shop công khai, nhập CSV (kế hoạch "Seller Shop, Onboarding & Bulk Import" §4) ----

/**
 * Cấp uy tín của shop do BE tính từ reputationScore (public-shop.service.ts trustLevel):
 * VIP >= 90, GOLD >= 75, SILVER >= 50, STANDARD < 50.
 * Khác TrustLevelKey (SRS BR-02: VIP / TRUSTED / STANDARD / RESTRICTED / UNTRUSTED) của người mua: nhóm còn chốt lại.
 */
export type ShopTrustLevel = 'VIP' | 'GOLD' | 'SILVER' | 'STANDARD'
export type ShopStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'CLOSED'

/**
 * GET /catalog/shops/:idOrSlug: hồ sơ shop công khai, đúng PublicShopService.profile của BE (2129648).
 * :idOrSlug là id shop hoặc slug, KHÔNG phải sellerId. Chỉ shop ACTIVE, không có thì 404 "Shop not found".
 */
export interface ShopProfile {
  id: string
  name: string
  slug: string
  headline: string | null
  description: string | null
  logoUrl: string | null
  bannerUrl: string | null
  ratingAvg: number
  reviewCount: number
  followerCount: number
  reputationScore: number
  warehouseAddress: string
  trustLevel: ShopTrustLevel
  /** Số sản phẩm đang bán */
  totalProducts: number
  /** Số phiên đấu giá đang diễn ra */
  activeAuctionsCount: number
  createdAt: string
}

/**
 * 1 sản phẩm trong GET /catalog/shops/:idOrSlug/products, đúng PublicShopService.products của BE (2129648).
 * Giá và tồn kho là của SKU rẻ nhất đang bán (skuId). BE không trả rating, trạng thái (chỉ liệt kê sản phẩm ACTIVE).
 */
export interface ShopProduct {
  id: string
  name: string
  slug: string
  description: string | null
  brand: string | null
  createdAt: string
  categoryId: string
  categoryName: string
  /** Ảnh chính, null khi sản phẩm chưa có ảnh */
  imageUrl: string | null
  skuId: string
  skuCode: string
  price: number
  originalPrice: number | null
  currency: string
  soldCount: number
  /** Số còn bán được của skuId ở kho mặc định; 0 = hết hàng */
  availableQuantity: number
  /** BE-REV-01 (43ebd0f): điểm trung bình & số lượng đánh giá sản phẩm */
  ratingAvg?: number
  reviewCount?: number
}

/** Trang sản phẩm của shop: meta chỉ có 4 trường (không có hasNextPage / hasPrevPage) */
export interface ShopProductPage {
  items: ShopProduct[]
  meta: Pick<PaginationMeta, 'page' | 'limit' | 'totalItems' | 'totalPages'>
}

/** 1 phiên trong GET /catalog/shops/:idOrSlug/auctions: chỉ phiên đang diễn ra, kết thúc sớm nhất trước */
export interface ShopAuction {
  id: string
  productId: string
  skuId: string
  title: string
  startPrice: number
  currentPrice: number
  bidIncrement: number
  currency: string
  startsAt: string
  endsAt: string
  productSlug: string
  imageUrl: string | null
}

/**
 * GET / PATCH /identity/seller/shop/me: shop của chính seller, đúng SellerShopView của BE (9a819c8,
 * seller-shop.service.ts toView). BE không trả trustLevel, số sản phẩm, số phiên đấu giá, CCCD.
 */
export interface MyShop {
  id: string
  sellerId: string
  name: string
  slug: string
  headline: string | null
  description: string | null
  logoUrl: string | null
  bannerUrl: string | null
  phone: string
  email: string | null
  warehouseAddress: string
  status: ShopStatus
  /** Lý do Admin đổi trạng thái gần nhất (đình chỉ / đóng), null nếu chưa từng đổi. BE cũng gửi email cho seller */
  statusReason: string | null
  statusChangedAt: string | null
  ratingAvg: number
  reviewCount: number
  followerCount: number
  reputationScore: number
  createdAt: string
  updatedAt: string
}

/** POST /identity/seller/register: mở shop. Thành công thì BE cấp luôn quyền SELLER */
export interface RegisterShopBody {
  /** 3–150 ký tự, không trùng shop khác */
  name: string
  /** Chữ thường, số và dấu gạch (vd "gom-su-bat-trang"). Bỏ trống thì BE sinh từ tên, trùng thì thêm số */
  slug?: string
  headline?: string
  /** Tối đa 5000 ký tự */
  description?: string
  logoUrl?: string
  bannerUrl?: string
  /** Số Việt Nam: 0 hoặc +84, rồi 3/5/7/8/9 và 8 số */
  phone: string
  email?: string
  /** 5–1000 ký tự */
  warehouseAddress: string
  /** Số CCCD hoặc mã số thuế, 5–100 ký tự */
  identityNumber: string
}

/** Kết quả POST /identity/seller/register (201): SellerShopView + roles mới của tài khoản (đã có SELLER) */
export type RegisteredShop = MyShop & { roles: Role[] }

/**
 * PATCH /identity/seller/shop/me: chỉ các trường này sửa được (tên, link, CCCD thì không).
 * null = xoá giá trị (gửi chuỗi rỗng thì BE báo link / email sai). Body rỗng thì BE trả 400.
 */
export interface UpdateShopBody {
  headline?: string | null
  description?: string | null
  logoUrl?: string | null
  bannerUrl?: string | null
  phone?: string
  email?: string | null
  warehouseAddress?: string
}

/** Chủ sở hữu shop trong GET /admin/shops/:id (AdminShopService.toDetail của BE) */
export interface AdminShopSeller {
  id: string
  fullName: string
  email: string
  phone: string | null
  status: UserStatus
}

/** Hồ sơ chi tiết shop cho Admin (GET /admin/shops/:id, PATCH /admin/shops/:id/status) */
export interface AdminShopDetail extends MyShop {
  seller: AdminShopSeller
}

/** GET /admin/shops (ListShopsQueryDto của BE: search, status, page, limit) */
export interface AdminShopQuery extends PageParams {
  /** Tìm theo tên shop, slug, email hoặc số điện thoại */
  search?: string
  status?: ShopStatus
}

/** PATCH /admin/shops/:id/status (UpdateShopStatusDto của BE) */
export interface UpdateShopStatusBody {
  status: ShopStatus
  /** Lý do đổi trạng thái, 1–500 ký tự */
  reason: string
}

export type ShopProductSort = 'newest' | 'popular' | 'price_asc' | 'price_desc'

/** GET /catalog/shops/:idOrSlug/products (ShopProductQueryDto của BE; limit tối đa 100, sort mặc định newest) */
export interface ShopProductQuery extends PageParams {
  keyword?: string
  categoryId?: string
  brand?: string
  minPrice?: number
  maxPrice?: number
  sort?: ShopProductSort
}

/**
 * 1 lỗi khi nhập CSV (BulkImportError của BE). row = số dòng trong file, dòng tiêu đề là 1.
 * 1 dòng có thể có nhiều lỗi (mỗi cột sai 1 lỗi); field là tên cột, ví dụ "price", "category_id".
 */
export interface BulkImportError {
  row: number
  field: string
  message: string
}

/**
 * POST /catalog/seller/products/bulk (multipart, trường "file"), đúng SellerBulkImportService.import của BE.
 * Dòng hợp lệ được tạo thành sản phẩm DRAFT, dòng lỗi bị bỏ qua và liệt kê trong errors.
 */
export interface BulkImportResult {
  importedCount: number
  errors: BulkImportError[]
}

// ---- Admin Dashboard (STORY-ADM-01) ----

export interface AdminDashboardOverview {
  totalRevenue: string
  refundedAmount?: string | number
  pendingRefundAmount?: string | number
  refundedOrders?: number
  totalOrders: number
  successfulOrders: number
  pendingOrders: number
  cancelledOrders: number
  totalProducts: number
  activeProducts: number
  inactiveProducts: number
  totalSkus: number
  totalCategories: number
  totalUsers: number
  activeUsers: number
  suspendedUsers: number
  totalInventoryItems: number
  outOfStockCount: number
  lowStockCount: number
}

export interface AdminPaymentBreakdown {
  method: string
  count: number
  totalAmount: string
}

export interface AdminCategoryBreakdown {
  id: string
  name: string
  count: number
}

export interface AdminRecentUser {
  id: string
  email: string
  fullName: string
  status: UserStatus
  createdAt: string
  roles: string[]
}

export interface AdminRecentProduct {
  id: string
  name: string
  /** BE 73c13fa: slug / ảnh chính / tên shop, có thể null */
  slug: string | null
  status: string
  brand: string | null
  imageUrl: string | null
  shopName: string | null
  createdAt: string
}

export interface AdminRecentOrder {
  id: string
  orderNumber: string
  status: string
  total: string
  currency: string
  paymentMethod: string
  buyerName: string | null
  buyerEmail: string | null
  createdAt: string
}

export interface AdminSystemHealth {
  status: string
  database: string
  serverUptime: number
  nodeVersion: string
  timestamp: string
}

export interface AdminDashboardStats {
  overview: AdminDashboardOverview
  paymentBreakdown: AdminPaymentBreakdown[]
  categoryBreakdown: AdminCategoryBreakdown[]
  recentUsers: AdminRecentUser[]
  recentProducts: AdminRecentProduct[]
  recentOrders: AdminRecentOrder[]
  systemHealth: AdminSystemHealth
}

// ---- Chat 1-1 người mua ↔ shop (BE main f31bfaf, module chat) ----
// Ghi đúng field BE trả. Tiền trong context (BE gửi chuỗi decimal) đổi sang number ở chat.api.ts.

export type ChatRole = 'BUYER' | 'SELLER'
export type ChatMessageType = 'TEXT' | 'IMAGE' | 'PRODUCT' | 'ORDER'

/** Ảnh trong tin IMAGE = kết quả POST /media/upload (folder chat), đổi mimetype → mimeType */
export interface ChatImage {
  url: string
  /** Đường dẫn trong kho, phải bắt đầu bằng "chat/" */
  key: string
  size: number
  mimeType: string
}

/** Thẻ sản phẩm BE tự tạo khi người mua mở hội thoại kèm productSlug */
export interface ChatProductContext {
  productSlug: string
  name: string
  imageUrl: string | null
  minPrice: number | null
}

/** Thẻ đơn hàng BE tự tạo khi người mua mở hội thoại kèm orderNumber */
export interface ChatOrderContext {
  orderNumber: string
  status: OrderStatus
  totalAmount: number
}

interface ChatMessageBase {
  id: string
  conversationId: string
  senderId: string
  senderRole: ChatRole
  clientMessageId: string
  readAt: string | null
  createdAt: string
}

/** 1 tin nhắn (ChatMessageEntity). Mỗi loại chỉ có 1 trong text / attachment / context */
export type ChatMessage = ChatMessageBase &
  (
    | { type: 'TEXT'; text: string; attachment: null; context: null }
    | { type: 'IMAGE'; text: null; attachment: ChatImage; context: null }
    | { type: 'PRODUCT'; text: null; attachment: null; context: ChatProductContext }
    | { type: 'ORDER'; text: null; attachment: null; context: ChatOrderContext }
  )

/** Shop / người mua kèm mỗi hội thoại: BE chưa trả (việc C1 trong plan chatbox v2), có thì FE hiện tên + ảnh */
export interface ChatConversationShop {
  name: string
  slug: string
  logoUrl: string | null
}
export interface ChatConversationBuyer {
  fullName: string
  avatarUrl: string | null
}

/**
 * 1 dòng ở GET /chat/conversations (ChatConversationItemResponse, BE 8f1c2d9). Danh sách gồm cả hội thoại mình là
 * người mua lẫn người bán: lọc theo `myRole` (BE 78915e9), qua chatRoleOf ở utils/chat.ts
 */
export interface ChatConversation {
  id: string
  shopId: string
  /** Vai trò của chính mình trong hội thoại */
  myRole: ChatRole
  /** null khi shop đã bị xoá */
  shop: ChatConversationShop | null
  /** Người mua: chỉ có khi mình là người bán của hội thoại */
  buyer: ChatConversationBuyer | null
  lastMessagePreview: string | null
  lastMessageAt: string | null
  /** Số tin chưa đọc của chính mình trong hội thoại */
  myUnreadCount: number
  createdAt: string
  updatedAt: string
}

/** POST /chat/conversations trả bản ghi hội thoại (ChatConversationEntity), khác dạng dòng trong danh sách */
export interface OpenedConversation {
  id: string
  buyerId: string
  sellerId: string
  shopId: string
  buyerUnreadCount: number
  sellerUnreadCount: number
  lastMessagePreview: string | null
  lastMessageAt: string | null
  createdAt: string
  updatedAt: string
}

/** POST /chat/conversations: chỉ người mua; tối đa 1 trong productSlug / orderNumber */
export interface OpenConversationBody {
  shopId: string
  productSlug?: string
  orderNumber?: string
}

/** POST /chat/conversations/:id/messages. clientMessageId: UUID do FE tạo, gửi lại dùng đúng mã cũ */
export type SendChatMessageBody =
  | { clientMessageId: string; type: 'TEXT'; text: string }
  | { clientMessageId: string; type: 'IMAGE'; image: ChatImage }

export interface SendChatMessageResult {
  message: ChatMessage
  /** true: tin này đã gửi trước đó (cùng clientMessageId), BE trả lại tin cũ */
  duplicate: boolean
}

/** GET /chat/conversations/:id/messages: mới nhất trước, nextCursor null = hết tin cũ */
export interface ChatHistoryPage {
  items: ChatMessage[]
  nextCursor: string | null
}

export interface ChatReadResult {
  readAt: string
  updated: number
}

/** Socket message:read: người kia đã đọc tới readAt */
export interface ChatReadEvent {
  conversationId: string
  userId: string
  readAt: string
}

/** Socket typing:start / typing:stop */
export interface ChatTypingEvent {
  conversationId: string
  userId: string
  isTyping: boolean
}

// ---- Trợ lý mua sắm AI: POST /ai/chat (BE chưa làm; hợp đồng theo plan chatbox v2 mục 4.5) ----

export interface AiChatImage {
  url: string
  key: string
}

export interface AiChatBody {
  sessionId: string
  message: string
  /** Chỉ người đã đăng nhập; ảnh đã upload vào folder ai */
  image?: AiChatImage
  /** BE bd66053: language = ngôn ngữ AI trả lời ('vi' | 'en'); key lạ trong context bị BE trả 400 */
  context?: { currentPath?: string; language?: 'vi' | 'en' }
}

/** Thẻ sản phẩm AI trả (BE AiProductCard). Trường BE có thể bỏ trống đã đổi về null ở ai.api.ts */
export interface AiProductCard {
  slug: string
  name: string
  imageUrl: string | null
  minPrice: number | null
  originalPrice: number | null
  unitsSold: number | null
  shop: { name: string; slug: string } | null
}

export type AiAction =
  | { type: 'SHOW_PRODUCTS' }
  | { type: 'SHOW_AUCTIONS' }
  | { type: 'NAVIGATE'; url: string; auctionIdOrCode?: string }
  | { type: 'OPEN_SEARCH'; url: string }
  | { type: 'HANDOFF_TO_SHOP'; shopSlug: string; productSlug?: string }

export interface AiChatReply {
  /** Markdown đơn giản (in đậm, gạch đầu dòng), không có link */
  reply: string
  products: AiProductCard[]
  auctions?: AiAuctionCard[]
  action: AiAction | null
  suggestions: string[]
}

// ---- Thông báo (BE d1223fe / 3fdc32d, NotificationModule): REST /notifications + socket /notification ----

/** NOTIFICATION_TYPES của BE (notification.constants.ts) */
export type NotificationType =
  | 'AUCTION_OUTBID'
  | 'AUCTION_SNIPED'
  | 'AUCTION_WON'
  | 'AUCTION_LOST'
  | 'AUCTION_PAYMENT_REMINDER'
  | 'AUCTION_PAYMENT_EXPIRED'
  | 'ORDER_CREATED'
  | 'ORDER_PAID'
  | 'ORDER_SHIPPED'
  | 'ORDER_DELIVERED'
  | 'ORDER_CANCELLED'
  | 'DISPUTE_OPENED'
  | 'DISPUTE_RESOLVED'
  | 'REFUND_COMPLETED'
  | 'SHOP_APPROVED'
  | 'SHOP_REJECTED'
  | 'SHOP_SUSPENDED'
  | 'PENALTY_APPLIED'
  | 'SYSTEM_ANNOUNCEMENT'
  // Flash Deal seller tự đăng ký (kế hoạch 23/11, BE-FDR-03 / 04)
  | 'FLASH_DEAL_INVITATION'
  | 'FLASH_DEAL_REGISTRATION_APPROVED'
  | 'FLASH_DEAL_REGISTRATION_REJECTED'
  | 'FLASH_DEAL_REGISTRATION_EXPIRED'
  | 'FLASH_DEAL_CAMPAIGN_CANCELLED'

/** Kênh người dùng tự bật / tắt được (USER_CONFIGURABLE_NOTIFICATION_CHANNELS) */
export type NotificationChannel = 'PUSH' | 'EMAIL'

/** 1 thông báo trong app (toPayload của BE). Cũng là payload của sự kiện socket `notification:new` */
export interface NotificationItem {
  id: string
  title: string
  content: string
  type: NotificationType
  isRead: boolean
  /** Link dạng BE (vd /orders/<uuid>, /seller/dashboard): đổi sang route FE bằng toAppPath (utils/notifications.ts) */
  actionUrl: string | null
  metadata: Record<string, unknown> | null
  createdAt: string
}

/** meta của GET /notifications */
export interface NotificationListMeta {
  page: number
  limit: number
  totalItems: number
  totalPages: number
  unreadCount: number
}

export interface NotificationPage {
  items: NotificationItem[]
  meta: NotificationListMeta
}

/** GET /notifications: limit tối đa 50; type là 1 loại cụ thể */
export interface NotificationQuery {
  page?: number
  limit?: number
  unreadOnly?: boolean
  type?: NotificationType
}

/** 1 dòng ở GET /notifications/preferences (mọi loại × 2 kênh). Body và kết quả của PATCH cũng dạng này */
export interface NotificationPreference {
  notificationType: NotificationType
  channel: NotificationChannel
  isEnabled: boolean
}

// ---- Coin (FE-COIN-01a; BE-COIN-01/02 Hoàng 2d5237f, 52fe8b7) ----

/** Loại biến động Coin (CHECK constraint của identity.coin_transactions) */
export type CoinSourceType =
  | 'REGISTER_BONUS'
  | 'ORDER_PAYMENT_REWARD'
  | 'AUCTION_PAYMENT_REWARD'
  | 'CHECKOUT_REDEEM'
  | 'CHECKOUT_REFUND'
  | 'REWARD_REVOKE'

/**
 * GET /coins/me. availableBalance = balance trừ Coin chào mừng còn khóa (mở khi đơn đầu tiên được thanh toán).
 * vndPerCoin / maxDiscountPercent / minCashPayableVnd là luật dùng Coin của BE (COIN_POLICY)
 */
export interface CoinWallet {
  balance: number
  availableBalance: number
  vndPerCoin: number
  maxDiscountPercent: number
  minCashPayableVnd: number
}

/** 1 dòng ở GET /coins/me/transactions. referenceId: id đơn hàng, riêng REGISTER_BONUS là id người dùng */
export interface CoinTransaction {
  id: string
  amountDelta: number
  balanceAfter: number
  sourceType: CoinSourceType
  referenceId: string
  /** Chỉ có khi thu hồi thưởng không đủ (số dư không được âm) */
  description: string | null
  createdAt: string
}

/** GET /coins/me/transactions?page&limit (limit tối đa 100): mới nhất trước */
export interface CoinTransactionPage {
  items: CoinTransaction[]
  page: number
  limit: number
  total: number
}

export interface CoinTransactionQuery {
  page?: number
  limit?: number
}

// ---- FE-AI-01: AI chat hỗ trợ đấu giá (BE ai-assistant.types.ts) ----

export interface AiAuctionCard {
  id: string
  auctionId: string
  code: string | null
  title: string
  imageUrl?: string | null
  status: AuctionStatus | string
  currentPrice: number
  bidStep: number
  minNextBid: number
  bidCount: number
  startTime: string | null
  endTime: string
  has3dModel: boolean
}

// ---- Admin Auction Monitor (FE-ADM-01; BE-ADM-01 Minh 793d286, quyền AUCTION.ADMIN_LIST) ----

/** Số phiên theo trạng thái, đếm trên toàn sàn (không theo bộ lọc / trang) */
export interface AdminAuctionSummary {
  liveCount: number
  upcomingCount: number
  settledCount: number
  paymentTimeoutCount: number
  endedCount: number
  failedCount: number
  cancelledCount: number
  totalCount: number
}

/** Cờ cảnh báo BE tự tính: gia hạn >= 3 lần, quá hạn thanh toán, cặp seller–bidder lặp lại, 2 người đua giá liên tục */
export type AdminAuctionFlag = 'FREQUENT_EXTENSIONS' | 'PAYMENT_TIMEOUT' | 'REPEATED_SELLER_BIDDER_PAIR' | 'RAPID_BID_PING_PONG'

/** 1 dòng ở GET /admin/auctions: phiên như GET /auctions + giá sàn, gia hạn, kết quả chốt phiên, người thắng thật */
export interface AdminAuctionListItem extends Auction {
  reservePrice: number
  reserveMet: boolean
  extensionCount: number
  maxExtensions: number
  /** PENDING_PAYMENT | PAID | PAYMENT_TIMEOUT …; null khi chưa chốt */
  settlementStatus: string | null
  winnerId: string | null
  winnerEmail: string | null
  winnerFullName: string | null
  orderId: string | null
  paymentDeadlineAt: string | null
  finalPrice: number | null
  suspiciousFlags: string[]
}

/** GET /admin/auctions: BE trả { items, summary, page, limit, total, totalPages } trong data */
export interface AdminAuctionPage {
  items: AdminAuctionListItem[]
  summary: AdminAuctionSummary
  page: number
  limit: number
  total: number
  totalPages: number
}

/**
 * Bộ lọc GET /admin/auctions. status: LIVE | UPCOMING | ENDED | PAYMENT_TIMEOUT | ALL hoặc trạng thái trong DB
 * (SETTLED, FAILED, CANCELLED). search: mã phiên hoặc tên sản phẩm. limit tối đa 100 (mặc định 12)
 */
export interface AdminAuctionQuery {
  status?: string
  sellerId?: string
  search?: string
  sort?: 'ending_soon' | 'newest' | 'price_asc' | 'price_desc' | 'popular' | 'extensions_desc'
  page?: number
  limit?: number
}

/** 1 lượt đặt giá trong GET /admin/auctions/:idOrCode: tên, email thật của người đặt (không che) */
export interface AdminAuctionBid {
  id: string
  bidderId: string
  bidderEmail: string | null
  bidderFullName: string | null
  amount: number
  status: string
  bidTime: string
}

export interface AdminAuctionStatusHistoryItem {
  id: string
  fromStatus: string | null
  toStatus: string
  actorId: string | null
  /** SYSTEM | SELLER | ADMIN … */
  actorType: string
  reason: string | null
  createdAt: string
}

export interface AdminAuctionExtension {
  id: string
  triggeredByBidId: string | null
  oldEndAt: string
  newEndAt: string
  extensionSeconds: number
  createdAt: string
}

export interface AdminAuctionSettlement {
  id: string
  winnerId: string
  winnerEmail: string | null
  winnerFullName: string | null
  winningBidId: string
  finalPrice: number
  currency: string
  status: string
  orderId: string | null
  paymentDeadlineAt: string
  settledAt: string
}

// ---- Cart Flash Deal (FE-FD-02) ----

export interface CartItemFlashDeal {
  itemId: string
  flashPrice: number
  regularPrice: number
  remainingQuota: number
  maxPerBuyer: number
  endsAt: string
}

// ---- Admin Flash Deals (FE-FD-03; khớp BE-FD-03 Minh 6ea6970) ----

export type AdminFlashDealItemStatus = 'ACTIVE' | 'PAUSED' | 'CANCELLED'

export interface RemoveAdminFlashDealItemResult {
  id: string
  campaignId: string
  mode: 'DELETED' | 'CANCELLED'
}

export interface AdminFlashDealSummary {
  activeCount: number
  scheduledCount: number
  endedCount: number
  cancelledCount?: number
  draftCount?: number
  totalItems: number
  totalSold: number
}

export interface AdminFlashDealCampaign extends FlashDealCampaign, Partial<FlashDealRegistrationRules> {
  itemCount: number
  totalQuota: number
  totalSold: number
  cancelReason?: string | null
  createdAt?: string
  updatedAt?: string
  /** Đếm đăng ký của seller theo trạng thái (BE a02323f) */
  registrationCounts?: FlashDealRegistrationCounts
  invitedAt?: string | null
}

export interface AdminFlashDealItem {
  id: string
  campaignId: string
  skuId: string
  skuCode: string
  productId: string
  productName: string
  productSlug: string
  imageUrl: string
  variantLabel?: string
  regularPrice: number
  availableQty: number
  flashPrice: number
  quotaQty: number
  soldQty: number
  maxPerBuyer: number
  status: AdminFlashDealItemStatus
}

export interface AdminFlashDealCampaignDetail extends AdminFlashDealCampaign {
  items: AdminFlashDealItem[]
}

export interface AdminFlashDealPage {
  items: AdminFlashDealCampaign[]
  summary: AdminFlashDealSummary
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface AdminFlashDealQuery {
  status?: FlashDealCampaignStatus | 'ALL'
  search?: string
  page?: number
  limit?: number
}

export interface AdminFlashDealCampaignBody {
  title: string
  startsAt: string
  endsAt: string
  status?: 'DRAFT' | 'SCHEDULED'
  /** Luật đăng ký của seller (BE-FDR-03). Chỉ gửi khi admin bật / đổi, null = tắt nhận đăng ký */
  registrationOpensAt?: string | null
  registrationClosesAt?: string | null
  minDiscountPercent?: number | null
  minReputation?: number | null
  maxItemsPerSeller?: number
}

export interface AdminFlashDealItemBody {
  skuId: string
  flashPrice: number
  quotaQty: number
  maxPerBuyer: number
  status?: AdminFlashDealItemStatus
}

export type UpdateAdminFlashDealItemBody = Partial<Omit<AdminFlashDealItemBody, 'skuId'>>

// ---- Flash Deal: seller tự đăng ký SKU, admin duyệt (kế hoạch 23/11, khớp BE a02323f) ----

/** Luật đăng ký của 1 đợt. registrationOpensAt null = đợt không nhận đăng ký (admin tự thêm SKU như cũ) */
export interface FlashDealRegistrationRules {
  registrationOpensAt: string | null
  registrationClosesAt: string | null
  /** % giảm tối thiểu riêng của đợt; null = luật chung (5% hoặc 1.000₫) */
  minDiscountPercent: number | null
  /** Điểm uy tín shop tối thiểu; null = không yêu cầu */
  minReputation: number | null
  maxItemsPerSeller: number
}

export type FlashDealRegistrationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN' | 'EXPIRED'
export type FlashDealRegistrationState = 'UPCOMING' | 'OPEN' | 'CLOSED'
export type FlashDealIneligibleReason = 'SHOP_NOT_ACTIVE' | 'LOW_REPUTATION' | 'LIMIT_REACHED' | 'REGISTRATION_CLOSED'

export interface FlashDealRegistrationCounts {
  pending: number
  approved: number
  rejected: number
}

export interface FlashDealRegistration {
  id: string
  campaignId: string
  campaignTitle: string
  status: FlashDealRegistrationStatus
  productId: string
  productName: string
  productSlug: string
  imageUrl: string | null
  skuId: string
  skuCode: string
  variantAttributes: Record<string, string> | null
  regularPrice: number
  flashPrice: number
  discountPercent: number
  quotaQty: number
  maxPerBuyer: number
  availableQty: number
  rejectReason: string | null
  reviewedAt: string | null
  /** Có khi APPROVED: item đã tạo trong đợt, để seller xem đã bán bao nhiêu */
  item: { id: string; status: AdminFlashDealItemStatus; soldQty: number; quotaQty: number } | null
  createdAt: string
  updatedAt: string
}

export interface AdminFlashDealRegistration extends FlashDealRegistration {
  seller: { id: string; shopName: string | null; shopSlug: string | null; reputationScore: number }
}

export interface SellerFlashDealCampaign extends FlashDealCampaign, FlashDealRegistrationRules {
  registrationState: FlashDealRegistrationState
  myRegistrations: FlashDealRegistrationCounts
  canRegister: boolean
  ineligibleReason: FlashDealIneligibleReason | null
}

export interface SellerFlashDealCampaignDetail extends SellerFlashDealCampaign {
  registrations: FlashDealRegistration[]
}

export interface SellerFlashDealQuery extends PageParams {
  state?: FlashDealRegistrationState
}

export interface FlashDealEligibleSku {
  productId: string
  productName: string
  imageUrl: string | null
  skuId: string
  skuCode: string
  variantAttributes: Record<string, string> | null
  price: number
  availableQty: number
}

export interface FlashDealEligibleSkuQuery extends PageParams {
  q?: string
}

export interface FlashDealRegistrationBody {
  skuId: string
  flashPrice: number
  quotaQty: number
  maxPerBuyer: number
}

export type UpdateFlashDealRegistrationBody = Partial<Omit<FlashDealRegistrationBody, 'skuId'>>

export interface AdminFlashDealRegistrationQuery extends PageParams {
  status?: FlashDealRegistrationStatus | 'ALL'
}

export interface FlashDealInviteResult {
  invited: number
  invitedAt: string
}

export * from './review'
export * from './engagement'
export * from './sellerAnalytics'
