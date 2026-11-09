import type { DisputeReason, DisputeStatus, OrderRefundStatus } from '@/types'

// Support Desk (demo 09/11): nhãn trạng thái hoàn tiền / khiếu nại và lý do khiếu nại. Màu như ORDER_STATUS (constants/orders.ts).

/** Người mua được khiếu nại trong 72 giờ kể từ lúc đơn DELIVERED (BR-07) */
export const DISPUTE_WINDOW_HOURS = 72

/** Mô tả khiếu nại 5–2000 ký tự (CreateOrderDisputeDto của BE) */
export const DISPUTE_DESCRIPTION_MIN = 5
export const DISPUTE_DESCRIPTION_MAX = 2000

export const REFUND_STATUS: Record<OrderRefundStatus, { label: string; pill: string }> = {
  REQUESTED: { label: 'Requested', pill: 'border-amber/40 bg-amber/10 text-amber-on-white' },
  PROCESSING: { label: 'Processing', pill: 'border-tertiary/30 bg-tertiary/10 text-tertiary' },
  COMPLETED: { label: 'Refunded', pill: 'border-success/30 bg-success/10 text-success' },
  REJECTED: { label: 'Rejected', pill: 'border-danger/30 bg-danger/10 text-danger' },
}

export const DISPUTE_STATUS: Record<DisputeStatus, { label: string; pill: string }> = {
  PENDING_STAFF_REVIEW: { label: 'Waiting for review', pill: 'border-amber/40 bg-amber/10 text-amber-on-white' },
  ACCEPTED_REFUND: { label: 'Refund approved', pill: 'border-success/30 bg-success/10 text-success' },
  REJECTED_PAY_SELLER: { label: 'Rejected, paid to seller', pill: 'border-line bg-canvas text-muted' },
}

/** Lý do khiếu nại, theo thứ tự hiện trong form */
export const DISPUTE_REASONS: { value: DisputeReason; label: string }[] = [
  { value: 'DAMAGED', label: 'Item arrived damaged' },
  { value: 'WRONG_ITEM', label: 'Wrong item or variant' },
  { value: 'COUNTERFEIT', label: 'Item looks counterfeit' },
  { value: 'MISSING_PARTS', label: 'Missing items or parts' },
  { value: 'NOT_AS_DESCRIBED', label: 'Not as described' },
  { value: 'OTHER', label: 'Other' },
]

export const disputeReasonLabel = (value: DisputeReason) => DISPUTE_REASONS.find((r) => r.value === value)?.label ?? value
