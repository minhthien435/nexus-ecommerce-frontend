import i18n from '@/i18n'
import { en, type Resources } from '@/locales/en'
import type { FieldError } from '@/types'
import { localizeServerMessage } from './messages'

export interface ApiErrorInit {
  statusCode?: number
  errorCode?: string
  /** Câu gốc; NestJS trả mảng khi validate lỗi */
  message?: string | string[]
  errors?: FieldError[]
  data?: unknown
  minNextBid?: number
  /**
   * Câu FE tự tạo và đã dịch theo ngôn ngữ giao diện (vd. giỏ hàng của khách lưu trên máy). Có thì hiện nguyên câu này,
   * không qua bộ lọc câu BE (bộ lọc coi câu tiếng Việt lạ là câu kỹ thuật và thay bằng câu chung). message vẫn là bản
   * gốc tiếng Anh cho console.
   */
  userMessage?: string
}

/** Envelope lỗi do BE (hoặc mock) trả về, có thể thiếu field. NestJS trả message dạng mảng khi validate lỗi. */
type ErrorPayload = Partial<ApiErrorInit> | null | undefined

// Thông báo hiện cho người dùng, theo ngôn ngữ giao diện lúc lỗi xảy ra (src/locales/*/errors.json).
// Không bao giờ đưa nguyên văn lỗi kỹ thuật của server ra giao diện.
type FriendlyKey = keyof Resources['errors']['friendly']
type CodeKey = keyof Resources['errors']['codes']
const friendly = (key: FriendlyKey) => i18n.t(`friendly.${key}`, { ns: 'errors' })

// Lỗi nghiệp vụ BE có mã riêng → câu cố định cho người dùng (đè câu BE gửi).
// Thêm mã mới: thêm vào codes trong errors.json của cả en và vi.
const codeMessage = (errorCode: string): string | undefined =>
  Object.hasOwn(en.errors.codes, errorCode) ? i18n.t(`codes.${errorCode as CodeKey}`, { ns: 'errors' }) : undefined

const STATUS_MESSAGE: Partial<Record<number, FriendlyKey>> = { 401: 'unauthorized', 403: 'forbidden', 404: 'notFound' }
const statusMessage = (statusCode: number) => friendly(STATUS_MESSAGE[statusCode] ?? 'validation')

// NestJS trả "Cannot GET /api/v1/..." khi BE chưa có route đó: tính năng chưa làm, hiện "Coming soon"
const ROUTE_NOT_FOUND = /^Cannot (GET|POST|PUT|PATCH|DELETE) \//

// Câu báo lỗi kỹ thuật của class-validator / NestJS / database, ví dụ "property phoneNumber should not exist"
const TECHNICAL_PATTERN =
  /should not exist|must be (a|an) |must not be empty|must be longer|must match|is not allowed|Cannot (read|find)|Internal server error|QueryFailedError|duplicate key|violates|undefined|null value|\bat \S+:\d+/i

const HTTP_REASON_PATTERN =
  /^(Unauthorized|Forbidden|Not Found|Bad Request|Conflict|Unprocessable Entity|Too Many Requests|\w+Exception)$/i

/** Chọn câu thông báo an toàn để hiển thị; câu gốc vẫn giữ trong `detail` để debug */
function toUserMessage(statusCode: number, raw: string | string[] | undefined): string | undefined {
  if (statusCode === 404 && typeof raw === 'string' && ROUTE_NOT_FOUND.test(raw)) return friendly('comingSoon')
  if (statusCode >= 500) return friendly('server')
  if (Array.isArray(raw)) return friendly('validation')
  if (raw && TECHNICAL_PATTERN.test(raw)) return friendly('validation')
  // Câu mặc định của HTTP ("Unauthorized", "Forbidden", "Not Found"...) cũng là câu kỹ thuật
  if (raw && HTTP_REASON_PATTERN.test(raw.trim())) return statusMessage(statusCode)
  // BE viết tiếng Việt: giao diện tiếng Anh thì dịch, tiếng Việt thì giữ câu đã biết (messages.ts)
  return raw && localizeServerMessage(raw, statusMessage(statusCode), i18n.language)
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
    message,
    errors = [],
    data = null,
    minNextBid,
    userMessage,
  }: ApiErrorInit = {}) {
    let resolvedMessage = userMessage ?? codeMessage(errorCode) ?? toUserMessage(statusCode, message) ?? friendly('unexpected')
    if (errorCode === 'BID_TOO_LOW' && minNextBid != null && !Number.isNaN(Number(minNextBid))) {
      const amount = `${Number(minNextBid).toLocaleString('vi-VN')}₫`
      resolvedMessage = i18n.t('friendly.bidAtLeast', { ns: 'errors', amount })
    }
    // Mọi ApiError (từ server, mock hay code) đều qua bước lọc này trước khi tới giao diện
    super(resolvedMessage)
    this.detail = Array.isArray(message) ? message.join('; ') : (message ?? null)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.errorCode = errorCode
    this.errors = errors
    this.data = data
    this.minNextBid = minNextBid
    if (this.message === friendly('comingSoon')) this.errorCode = 'NOT_IMPLEMENTED'
  }

  static from(payload: ErrorPayload, fallbackStatus: number) {
    const statusCode = payload?.statusCode ?? fallbackStatus
    const raw = payload?.message
    const rawObj = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null
    const minNextRaw = rawObj?.minNextBid ?? (rawObj?.data as Record<string, unknown> | undefined)?.minNextBid
    const minNextBid = minNextRaw != null && !Number.isNaN(Number(minNextRaw)) ? Number(minNextRaw) : undefined

    // Constructor tự lọc và dịch câu gốc (1 lần, theo ngôn ngữ hiện tại)
    const error = new ApiError({
      statusCode,
      errorCode: payload?.errorCode,
      message: raw,
      errors: payload?.errors ?? [],
      data: payload?.data ?? null,
      minNextBid,
    })
    if (import.meta.env.DEV && error.detail && error.detail !== error.message) {
      console.warn(`[api] ${statusCode} ${error.errorCode}: ${error.detail}`)
    }
    return error
  }

  // Lỗi theo field dạng { email: 'Email không đúng định dạng' } để đổ thẳng vào form
  get fieldErrors(): Record<string, string> {
    const invalid = friendly('invalidValue')
    return Object.fromEntries(
      this.errors.map((e) => [
        e.field,
        TECHNICAL_PATTERN.test(e.message) ? invalid : localizeServerMessage(e.message, invalid, i18n.language),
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
  const apiError = new ApiError({ statusCode: 0, errorCode: 'CLIENT_ERROR' })
  apiError.detail = error instanceof Error ? error.message : String(error)
  if (import.meta.env.DEV) console.warn('[unexpected error]', error)
  return apiError
}
