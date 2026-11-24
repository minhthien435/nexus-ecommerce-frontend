import { toApiError } from '@/api'
import i18n from '@/i18n'

// Mã lỗi BE của Support Desk (OrderCancelService / OrderRefundService) → key dịch trong namespace `support`.
// Mã khác giữ câu của toApiError (đã đổi lỗi kỹ thuật thành câu dễ hiểu). Lỗi gốc vẫn nằm trong error.detail / console.
export type SupportErrorKey =
  | 'errors.ORDER_NOT_FOUND'
  | 'errors.ORDER_STATUS_INVALID'
  | 'errors.CANNOT_CANCEL_ORDER_IN_STATUS'
  | 'errors.IDEMPOTENCY_KEY_REUSED'
  | 'errors.REFUND_PROVIDER_UNAVAILABLE'
  | 'errors.REFUND_NOT_FOUND'
  | 'errors.REFUND_TRANSITION_NOT_ALLOWED'
  | 'errors.REFUND_BANK_REFERENCE_EXISTS'
  | 'errors.REFUND_REJECT_NOT_ALLOWED'
  | 'errors.DISPUTE_NOT_FOUND'
  | 'errors.DISPUTE_ALREADY_RESOLVED'
  | 'errors.DISPUTE_NOT_ALLOWED'
  | 'errors.DISPUTE_WINDOW_EXPIRED'

const MESSAGE_KEYS: Record<string, SupportErrorKey> = {
  ORDER_NOT_FOUND: 'errors.ORDER_NOT_FOUND',
  ORDER_STATUS_INVALID: 'errors.ORDER_STATUS_INVALID',
  CANNOT_CANCEL_ORDER_IN_STATUS: 'errors.CANNOT_CANCEL_ORDER_IN_STATUS',
  IDEMPOTENCY_KEY_REUSED: 'errors.IDEMPOTENCY_KEY_REUSED',
  REFUND_PROVIDER_UNAVAILABLE: 'errors.REFUND_PROVIDER_UNAVAILABLE',
  REFUND_NOT_FOUND: 'errors.REFUND_NOT_FOUND',
  REFUND_TRANSITION_NOT_ALLOWED: 'errors.REFUND_TRANSITION_NOT_ALLOWED',
  REFUND_BANK_REFERENCE_EXISTS: 'errors.REFUND_BANK_REFERENCE_EXISTS',
  REFUND_REJECT_NOT_ALLOWED: 'errors.REFUND_REJECT_NOT_ALLOWED',
  DISPUTE_NOT_FOUND: 'errors.DISPUTE_NOT_FOUND',
  DISPUTE_ALREADY_RESOLVED: 'errors.DISPUTE_ALREADY_RESOLVED',
  DISPUTE_NOT_ALLOWED: 'errors.DISPUTE_NOT_ALLOWED',
  DISPUTE_WINDOW_EXPIRED: 'errors.DISPUTE_WINDOW_EXPIRED',
}

export const supportErrorKey = (errorCode: string): SupportErrorKey | null => MESSAGE_KEYS[errorCode] ?? null

export const supportErrorText = (error: unknown) => {
  const apiError = toApiError(error)
  const key = supportErrorKey(apiError.errorCode)
  return key ? i18n.t(key, { ns: 'support' }) : apiError.message
}
