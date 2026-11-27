// Quy tắc nghiệp vụ dùng ở FE, theo THUC_TAP/business-rules-nexus.docx (BR-NEXUS-V1.0).
// FE chỉ dùng để hiển thị và chặn sớm cho người dùng dễ hiểu; BE vẫn là nơi kiểm tra cuối cùng.
import type { AuctionStatus, OrderPaymentMethod, ProductStatus, Role, TrustLevelKey, User } from '@/types'

// BR-01.4: vai trò
export const ROLES = {
  BUYER: 'BUYER',
  SELLER: 'SELLER',
  STAFF: 'STAFF',
  ADMIN: 'ADMIN',
} as const satisfies Record<Role, Role>

// Tên hiển thị của role (màn Admin)
export const ROLE_LABELS: Record<Role, string> = {
  BUYER: 'Buyer',
  SELLER: 'Seller',
  STAFF: 'Support staff',
  ADMIN: 'Admin',
}

// BR-02.1: cấp uy tín theo điểm (0–100, tài khoản mới 50 điểm). Đây là thang HIỂN THỊ của FE (huy hiệu);
// cấp BE gửi về được đổi sang thang này ở utils/trustLevel.ts. Được đặt giá hay không KHÔNG theo cấp mà theo
// điểm, đúng luật BE (MIN_BID_REPUTATION); BE không có hạn mức giá thầu theo cấp nên FE cũng không chặn.
export interface TrustLevel {
  label: string
  minScore: number
  /** Class Tailwind cho huy hiệu cấp uy tín */
  badgeClass: string
}

/**
 * BE auction.service placeBid: điểm uy tín < 50 (hoặc tài khoản đang bị hạn chế) → 403 REPUTATION_TOO_LOW.
 * BE coi người chưa có điểm là 50. Trạng thái "bị hạn chế" FE không biết trước: BE vẫn là nơi chặn cuối.
 */
export const MIN_BID_REPUTATION = 50

/** Điểm này có được đặt giá không (cùng luật với BE) */
export const canBidWithScore = (score: number | null | undefined) => (score ?? 50) >= MIN_BID_REPUTATION

export const TRUST_LEVELS: Record<TrustLevelKey, TrustLevel> = {
  VIP: { label: 'VIP', minScore: 90, badgeClass: 'bg-amber-100 text-amber-800' },
  TRUSTED: { label: 'Trusted', minScore: 80, badgeClass: 'bg-green-100 text-green-700' },
  STANDARD: { label: 'Standard', minScore: 50, badgeClass: 'bg-canvas text-muted' },
  RESTRICTED: { label: 'Restricted', minScore: 30, badgeClass: 'bg-orange-100 text-orange-700' },
  UNTRUSTED: { label: 'Untrusted', minScore: 0, badgeClass: 'bg-red-100 text-red-700' },
}

// Điểm uy tín -> mã cấp (VIP, TRUSTED, ...)
export function trustLevelOf(score: number): TrustLevelKey {
  const entries = Object.entries(TRUST_LEVELS) as [TrustLevelKey, TrustLevel][]
  return entries.find(([, level]) => score >= level.minScore)?.[0] ?? 'UNTRUSTED'
}

export type BidEligibilityReasonKey = 'belowThreshold'

// Người dùng có được đặt giá không: cùng luật với BE (điểm từ MIN_BID_REPUTATION). Trả key dịch để caller gọi t().
export function checkBidEligibility(user: Pick<User, 'reputationScore'> | null | undefined): {
  allowed: boolean
  reasonKey?: BidEligibilityReasonKey
} {
  return canBidWithScore(user?.reputationScore) ? { allowed: true } : { allowed: false, reasonKey: 'belowThreshold' }
}

/** Tên cách thanh toán hiện cho người dùng (đơn cũ trước khi đổi sang PayOS vẫn là STRIPE) */
export const PAYMENT_METHOD_LABELS: Record<OrderPaymentMethod, string> = {
  PAYOS: 'Bank transfer / VietQR (PayOS)',
  COD: 'Cash on delivery',
  STRIPE: 'Card (Stripe)',
}

// BR-03.1: trạng thái sản phẩm
export const PRODUCT_STATUS = {
  DRAFT: 'DRAFT',
  ACTIVE: 'ACTIVE',
  OUT_OF_STOCK: 'OUT_OF_STOCK',
  ARCHIVED: 'ARCHIVED',
} as const satisfies Record<ProductStatus, ProductStatus>

// BR-05.1: trạng thái phiên đấu giá
export const AUCTION_STATUS = {
  SCHEDULED: 'SCHEDULED',
  LIVE: 'LIVE',
  PAUSED: 'PAUSED',
  ENDED: 'ENDED',
  SETTLED: 'SETTLED',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
  DRAFT: 'DRAFT',
} as const satisfies Record<AuctionStatus, AuctionStatus>

// BR-07: thời hạn bảo vệ người mua (72 giờ kể từ lúc đơn chuyển sang DELIVERED được quyền gửi khiếu nại / trả hàng)
export const DISPUTE_WINDOW_HOURS = 72

// FE-REP-01: ngưỡng điểm uy tín shop tối thiểu để tạo phiên đấu giá (đồng bộ BE-REP-02)
export const MIN_SELLER_REPUTATION = 70
export const PROFILE_COMPLETION_REWARD_POINTS = 15
export const SHOP_PROFILE_COMPLETION_REWARD_POINTS = 10
export const ORDER_COMPLETION_REWARD_POINTS = 5

// Chống cày uy tín và giá 0₫ (anh Minh chốt 23/11, khớp BE catalog-pricing / auction-lifecycle / reputation-policy constants)
/** Giá bán và giá gốc tối thiểu của 1 SKU (form sản phẩm, nhập CSV) */
export const MIN_SKU_PRICE = 1_000
/** Giá Flash Deal tối thiểu (admin thêm SKU, seller đăng ký) */
export const MIN_FLASH_PRICE = MIN_SKU_PRICE
/** Giá khởi điểm và giá sàn tối thiểu của phiên đấu giá (BE CreateAuctionDto / UpdateAuctionDto, 2d30bff) */
export const MIN_AUCTION_PRICE = 50_000
/** Bước giá tối thiểu của phiên đấu giá */
export const MIN_AUCTION_BID_INCREMENT = 10_000
/** Giá đặt tối thiểu của 1 lượt bid (BE PlaceBidDto) */
export const MIN_AUCTION_BID_AMOUNT = 1_000
/** Đơn chỉ được cộng uy tín cho shop khi tiền hàng sau khi trừ Coin (subtotal - discount_amount) đạt mức này */
export const MIN_ORDER_NET_SUBTOTAL_FOR_REPUTATION = 50_000
/** Mỗi người mua chỉ làm shop được cộng uy tín 1 lần trong khoảng này (tính từ lần được cộng trước) */
export const REPUTATION_BUYER_COOLDOWN_DAYS = 30

/** Câu ngắn về cách cộng điểm theo đơn, dùng chung ở mọi chỗ giải thích điểm uy tín shop */
export const ORDER_REWARD_RULE = `+${ORDER_COMPLETION_REWARD_POINTS} per order completed without a dispute, when the goods are worth at least ${MIN_ORDER_NET_SUBTOTAL_FOR_REPUTATION.toLocaleString('en-US')}₫ after Coins; each buyer counts once every ${REPUTATION_BUYER_COOLDOWN_DAYS} days; max 100`
