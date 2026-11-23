import type { FieldError } from '@/types'
import { toEnglish } from './messages'

export interface ApiErrorInit {
  statusCode?: number
  errorCode?: string
  message?: string
  errors?: FieldError[]
  data?: unknown
  minNextBid?: number
}

/** Envelope lỗi do BE (hoặc mock) trả về, có thể thiếu field. NestJS trả message dạng mảng khi validate lỗi. */
type ErrorPayload = (Omit<Partial<ApiErrorInit>, 'message'> & { message?: string | string[] }) | null | undefined

// Thông báo hiện cho người dùng. Không bao giờ đưa nguyên văn lỗi kỹ thuật của server ra giao diện.
const FRIENDLY_MESSAGES = {
  validation: 'Some information is not valid. Please check the form and try again.',
  server: 'Something went wrong on our side. Please try again in a moment.',
  unexpected: 'Something went wrong. Please try again.',
  401: 'Please sign in to continue.',
  403: 'You do not have permission to do this.',
  404: 'We could not find what you were looking for.',
  comingSoon: 'Coming soon. This feature is not available yet.',
} as const

// Lỗi nghiệp vụ BE có mã riêng → câu cố định cho người dùng (đè câu BE gửi)
const CODE_MESSAGES: Record<string, string> = {
  // BE 41b38e0: người bán thêm vào giỏ / đặt hàng sản phẩm của chính shop mình
  CANNOT_BUY_OWN_PRODUCT: 'This product is from your own shop, so you cannot buy it.',
  // BE 2b2e3cb, 51ed6a3: đấu giá (Task A8, Sprint 3.2)
  CANNOT_BID_OWN_AUCTION: 'You cannot bid on your own auction.',
  BID_TOO_LOW: 'Your bid must be at least the minimum required amount.',
  AUCTION_NOT_ACTIVE: 'This auction is not currently active.',
  AUCTION_NOT_FOUND: 'The requested auction could not be found.',
  AUCTION_ALREADY_CLOSED: 'This auction has already closed.',
  AUCTION_NOT_OWNED: 'You do not own this auction.',
  ALREADY_HIGHEST_BIDDER: 'You are already the highest bidder for this auction.',
  REPUTATION_TOO_LOW: 'Your reputation score is too low to participate in this auction.',
  AUCTION_CANCEL_HAS_BIDS: 'Cannot cancel an auction that already has bids.',
  AUCTION_CANNOT_CANCEL: 'This auction cannot be cancelled.',
  INVALID_RESERVE_PRICE: 'The reserve price cannot be lower than the starting price.',
  INVALID_AUCTION_SCHEDULE: 'End time must be after start time and in the future.',
  AUCTION_ALREADY_STARTED: 'This auction has already started and can no longer be edited.',
  AUCTION_SKU_INELIGIBLE: 'The selected product variant is not eligible for auction.',
  AUCTION_SKU_NOT_OWNED_OR_INELIGIBLE: 'You do not own an eligible product with this variant.',
  AUCTION_ALREADY_OPEN: 'This variant already has an active or scheduled auction.',
  SELLER_AUCTION_INELIGIBLE: 'Your shop must be active and meet the minimum reputation requirement to create auctions.',
  // GHN Shipping error codes (ee83576)
  GHN_CONFIG_MISSING: 'Shipping is not set up yet, contact Nexus',
  GHN_ORIGIN_UNAVAILABLE: 'Shipping is not set up yet, contact Nexus',
  GHN_CREATE_ORDER_FAILED: 'GHN could not create the shipment, try again',
  GHN_REQUEST_FAILED: 'GHN could not create the shipment, try again',
  GHN_GATEWAY_TIMEOUT: 'GHN could not create the shipment, try again',
  // BE ab82834: GHN từ chối địa chỉ (vd tên đường không thuộc phường đã chọn), 400 tách khỏi GHN_REQUEST_FAILED
  GHN_ADDRESS_INVALID: 'GHN cannot deliver to this address. Check that the street belongs to the selected ward.',
  // Coin redemption error codes (BE-COIN-02, FE-COIN-01b)
  COIN_INSUFFICIENT_BALANCE: 'Your available Nexus Coin balance is not enough for this discount.',
  COIN_DISCOUNT_LIMIT_EXCEEDED:
    'The selected Coin amount exceeds the maximum discount allowed for this order (up to 30% of items subtotal, leaving at least 10,000₫ payable).',
  COIN_SELECTION_LOCKED: 'Coin selection is locked because a PayOS payment link has already been created for this order.',
  // Flash Deal cart / checkout error codes (BE-FD-04, FE-FD-02)
  FLASH_DEAL_SOLD_OUT: 'This Flash Deal has sold out. Reload your cart to see the current regular price.',
  FLASH_DEAL_LIMIT_EXCEEDED: 'You have reached the per-buyer limit for this Flash Deal item.',
  FLASH_DEAL_ENDED: 'This Flash Deal has ended. Reload your cart to review updated prices.',
  FLASH_DEAL_PRICE_CHANGED: 'This Flash Deal price has changed. Reload your cart to review the updated price.',
  FLASH_DEAL_IDENTITY_MISMATCH: 'This Flash Deal offer changed or no longer applies. Reload your cart to continue.',
  FLASH_DEAL_AMBIGUOUS: 'This item has overlapping Flash Deals right now. Reload your cart to refresh pricing.',
  FLASH_DEAL_UPCOMING: 'This Flash Deal has not started yet. Reload your cart to review regular pricing.',
  FLASH_DEAL_PAUSED: 'This Flash Deal is temporarily paused. Reload your cart to see the current price.',
  FLASH_DEAL_EXPECTATION_DUPLICATE: 'Duplicate Flash Deal items were found in your checkout request. Reload your cart and try again.',
  // Admin Flash Deal error codes (BE-FD-03, FE-FD-03)
  FLASH_DEAL_CAMPAIGN_NOT_FOUND: 'This Flash Deal campaign could not be found.',
  FLASH_DEAL_ITEM_NOT_FOUND: 'This Flash Deal item could not be found.',
  FLASH_DEAL_NOT_EDITABLE: 'This Flash Deal campaign can no longer be edited.',
  FLASH_DEAL_ALREADY_CLOSED: 'This Flash Deal campaign has already ended or been cancelled.',
  FLASH_DEAL_PRICE_LOCKED: 'Flash price cannot be changed after a campaign goes live.',
  FLASH_DEAL_SKU_OVERLAP: 'This SKU already belongs to another overlapping active or scheduled campaign.',
  FLASH_DEAL_ITEM_DUPLICATE: 'This SKU is already included in this Flash Deal campaign.',
  FLASH_DEAL_PRODUCT_DUPLICATE: 'Another SKU of this product is already active in this campaign.',
  SKU_IN_ACTIVE_AUCTION: 'This SKU is currently assigned to an active or scheduled auction.',
  INVALID_FLASH_DEAL_PRICE: 'Flash price must be at least 5% or 1,000₫ lower than the regular price.',
  INVALID_FLASH_DEAL_SCHEDULE: 'The campaign start or end schedule is invalid for its current status.',
  QUOTA_BELOW_SOLD: 'Quota cannot be lower than the number of units already sold.',
  // Seller đăng ký SKU vào Flash Deal, admin duyệt (kế hoạch 23/11)
  FLASH_DEAL_REGISTRATION_CLOSED: 'Registration for this flash sale is closed.',
  FLASH_DEAL_REGISTRATION_NOT_FOUND: 'This registration could not be found. It may have been withdrawn.',
  FLASH_DEAL_REGISTRATION_NOT_EDITABLE: 'This registration has already been reviewed or the deadline has passed, so it can no longer be changed.',
  FLASH_DEAL_REGISTRATION_LIMIT: 'You have registered the maximum number of SKUs for this flash sale.',
  FLASH_DEAL_SELLER_NOT_ELIGIBLE: 'Your shop does not meet the requirements for this flash sale.',
  FLASH_DEAL_SKU_NOT_OWNED: 'This SKU could not be found in your shop.',
  INVALID_FLASH_DEAL_REGISTRATION_WINDOW: 'Registration must open before it closes, and close no later than the sale start time.',
}

// NestJS trả "Cannot GET /api/v1/..." khi BE chưa có route đó: tính năng chưa làm, hiện "Coming soon"
const ROUTE_NOT_FOUND = /^Cannot (GET|POST|PUT|PATCH|DELETE) \//

// Câu báo lỗi kỹ thuật của class-validator / NestJS / database, ví dụ "property phoneNumber should not exist"
const TECHNICAL_PATTERN =
  /should not exist|must be (a|an) |must not be empty|must be longer|must match|is not allowed|Cannot (read|find)|Internal server error|QueryFailedError|duplicate key|violates|undefined|null value|\bat \S+:\d+/i

const HTTP_REASON_PATTERN =
  /^(Unauthorized|Forbidden|Not Found|Bad Request|Conflict|Unprocessable Entity|Too Many Requests|\w+Exception)$/i

/** Chọn câu thông báo an toàn để hiển thị; câu gốc vẫn giữ trong `detail` để debug */
function toUserMessage(statusCode: number, raw: string | string[] | undefined): string | undefined {
  if (statusCode === 404 && typeof raw === 'string' && ROUTE_NOT_FOUND.test(raw)) return FRIENDLY_MESSAGES.comingSoon
  if (statusCode >= 500) return FRIENDLY_MESSAGES.server
  if (Array.isArray(raw)) return FRIENDLY_MESSAGES.validation
  if (raw && TECHNICAL_PATTERN.test(raw)) return FRIENDLY_MESSAGES.validation
  // Câu mặc định của HTTP ("Unauthorized", "Forbidden", "Not Found"...) cũng là câu kỹ thuật
  if (raw && HTTP_REASON_PATTERN.test(raw.trim())) {
    return FRIENDLY_MESSAGES[statusCode as 401 | 403 | 404] ?? FRIENDLY_MESSAGES.validation
  }
  // BE viết tiếng Việt, giao diện là tiếng Anh
  return raw && toEnglish(raw, FRIENDLY_MESSAGES[statusCode as 401 | 403 | 404] ?? FRIENDLY_MESSAGES.validation)
}

export class ApiError extends Error {
  statusCode: number
  errorCode: string
  errors: FieldError[]
  data: unknown
  minNextBid?: number
  /** Câu lỗi gốc từ server, chỉ dùng để debug (console), không hiển thị cho người dùng */
  detail: string | null

  constructor({
    statusCode = 500,
    errorCode = 'INTERNAL_SERVER_ERROR',
    message = FRIENDLY_MESSAGES.unexpected,
    errors = [],
    data = null,
    minNextBid,
  }: ApiErrorInit = {}) {
    let resolvedMessage = CODE_MESSAGES[errorCode] ?? toUserMessage(statusCode, message) ?? FRIENDLY_MESSAGES.unexpected
    if (errorCode === 'BID_TOO_LOW' && minNextBid != null && !Number.isNaN(Number(minNextBid))) {
      resolvedMessage = `Your bid must be at least ${Number(minNextBid).toLocaleString('vi-VN')}₫.`
    }
    // Mọi ApiError (từ server, mock hay code) đều qua bước lọc này trước khi tới giao diện
    super(resolvedMessage)
    this.detail = message
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.errorCode = errorCode
    this.errors = errors
    this.data = data
    this.minNextBid = minNextBid
    if (this.message === FRIENDLY_MESSAGES.comingSoon) this.errorCode = 'NOT_IMPLEMENTED'
  }

  static from(payload: ErrorPayload, fallbackStatus: number) {
    const statusCode = payload?.statusCode ?? fallbackStatus
    const raw = payload?.message
    const rawObj = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null
    const minNextRaw = rawObj?.minNextBid ?? (rawObj?.data as Record<string, unknown> | undefined)?.minNextBid
    const minNextBid = minNextRaw != null && !Number.isNaN(Number(minNextRaw)) ? Number(minNextRaw) : undefined

    const error = new ApiError({
      statusCode,
      errorCode: payload?.errorCode,
      message: toUserMessage(statusCode, raw),
      errors: payload?.errors ?? [],
      data: payload?.data ?? null,
      minNextBid,
    })
    error.detail = Array.isArray(raw) ? raw.join('; ') : (raw ?? null)
    if (import.meta.env.DEV && error.detail && error.detail !== error.message) {
      console.warn(`[api] ${statusCode} ${error.errorCode}: ${error.detail}`)
    }
    return error
  }

  // Lỗi theo field dạng { email: 'Email không đúng định dạng' } để đổ thẳng vào form
  get fieldErrors(): Record<string, string> {
    return Object.fromEntries(
      this.errors.map((e) => [
        e.field,
        TECHNICAL_PATTERN.test(e.message) ? 'This value is not valid.' : toEnglish(e.message, 'This value is not valid.'),
      ]),
    )
  }
}

/** Tính năng gọi tới API mà BE chưa làm (route chưa có): giao diện nên hiện "Coming soon" thay vì báo lỗi */
export const isComingSoon = (error: unknown) => error instanceof ApiError && error.errorCode === 'NOT_IMPLEMENTED'

/** Kiểm tra một giá trị bắt được trong catch có phải ApiError không */
export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError

/**
 * Đổi giá trị bắt được trong catch (kiểu unknown) thành ApiError để đọc statusCode, fieldErrors...
 *   catch (e) { const error = toApiError(e); setErrors(error.fieldErrors) }
 * Lỗi không đến từ API (lỗi JavaScript, thư viện) KHÔNG đưa câu gốc ra giao diện: message là câu chung,
 * câu gốc nằm trong detail và chỉ in ra console khi chạy dev.
 */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  // statusCode 0: lỗi phía trình duyệt, không phải lỗi máy chủ
  const apiError = new ApiError({ statusCode: 0, errorCode: 'CLIENT_ERROR', message: FRIENDLY_MESSAGES.unexpected })
  apiError.detail = error instanceof Error ? error.message : String(error)
  if (import.meta.env.DEV) console.warn('[unexpected error]', error)
  return apiError
}
