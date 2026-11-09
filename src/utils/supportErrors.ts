import { toApiError } from '@/api'

// Mã lỗi BE của Support Desk (OrderCancelService / OrderRefundService) → câu cho nhân viên. Mã khác giữ câu của
// toApiError (đã đổi lỗi kỹ thuật thành câu dễ hiểu). Lỗi gốc vẫn nằm trong error.detail / console.
const MESSAGES: Record<string, string> = {
  ORDER_NOT_FOUND: 'This order no longer exists.',
  ORDER_STATUS_INVALID: 'This order is no longer delivered, so the dispute cannot be resolved here.',
  CANNOT_CANCEL_ORDER_IN_STATUS: 'This order can no longer be cancelled. Only unpaid, paid or preparing orders can be cancelled.',
  IDEMPOTENCY_KEY_REUSED: 'This cancellation was already sent with a different reason. Close the dialog and try again.',
  REFUND_PROVIDER_UNAVAILABLE: 'The refund service is unavailable, so the order was not cancelled. Please try again in a moment.',
  REFUND_NOT_FOUND: 'This refund request no longer exists.',
  REFUND_TRANSITION_NOT_ALLOWED: 'This refund has already moved to another step. Refresh the list to see its latest status.',
  REFUND_BANK_REFERENCE_EXISTS: 'This bank reference code is already used by another refund.',
  REFUND_REJECT_NOT_ALLOWED: 'This refund comes from an approved dispute, so it cannot be rejected. Transfer the money to the buyer instead.',
  DISPUTE_NOT_FOUND: 'This dispute record no longer exists.',
  DISPUTE_ALREADY_RESOLVED: 'This dispute has already been resolved.',
  DISPUTE_NOT_ALLOWED: 'This order cannot be disputed.',
  DISPUTE_WINDOW_EXPIRED: 'The 72-hour dispute window has expired.',
}

export const supportErrorText = (error: unknown) => {
  const apiError = toApiError(error)
  return MESSAGES[apiError.errorCode] ?? apiError.message
}
