import i18n from '@/i18n'
import type { OrderStatus } from '@/types'

// Hiển thị trạng thái đơn hàng (máy trạng thái NEX-301.2 / BR-04). Màu theo DESIGN.md: chờ trả tiền dùng amber,
// đang chạy dùng xanh dương, xong dùng xanh lá, huỷ dùng đỏ.
export const ORDER_STATUS: Record<OrderStatus, { label: string; icon: string; pill: string }> = {
  PENDING_PAYMENT: { label: 'Pending payment', icon: 'schedule', pill: 'border-amber/40 bg-amber/10 text-amber-on-white' },
  PAID: { label: 'Paid', icon: 'payments', pill: 'border-tertiary/30 bg-tertiary/10 text-tertiary' },
  PROCESSING: { label: 'Processing', icon: 'inventory_2', pill: 'border-tertiary/30 bg-tertiary/10 text-tertiary' },
  SHIPPED: { label: 'Shipping', icon: 'local_shipping', pill: 'border-tertiary/30 bg-tertiary/10 text-tertiary' },
  DELIVERED: { label: 'Delivered', icon: 'check_circle', pill: 'border-success/30 bg-success/10 text-success' },
  COMPLETED: { label: 'Completed', icon: 'verified', pill: 'border-success/30 bg-success/10 text-success' },
  PAYMENT_FAILED: { label: 'Payment failed', icon: 'error', pill: 'border-danger/30 bg-danger/10 text-danger' },
  CANCELLED: { label: 'Cancelled', icon: 'cancel', pill: 'border-danger/30 bg-danger/10 text-danger' },
  REFUND_REQUESTED: { label: 'Refund pending', icon: 'replay', pill: 'border-amber/40 bg-amber/10 text-amber-on-white' },
  REFUNDED: { label: 'Refunded', icon: 'payments', pill: 'border-line bg-canvas text-muted' },
}

/** Các bước của 1 đơn bình thường, theo thứ tự (dòng thời gian ở trang chi tiết) */
export const ORDER_FLOW: { status: OrderStatus; title: string; hint: string }[] = [
  { status: 'PENDING_PAYMENT', title: 'Order placed', hint: 'Items are held for you for 15 minutes.' },
  { status: 'PAID', title: 'Payment confirmed', hint: 'The seller has been asked to prepare your order.' },
  { status: 'PROCESSING', title: 'Preparing', hint: 'The seller is packing your items.' },
  { status: 'SHIPPED', title: 'Shipped', hint: 'Your parcel is on the way.' },
  { status: 'DELIVERED', title: 'Delivered', hint: 'Your parcel has been delivered.' },
]

/** Tab ở trang Đơn hàng của tôi. Không gọi thêm API để đếm số đơn từng tab (mỗi tab chỉ 1 request khi bấm) */
export const ORDER_TABS: { status: OrderStatus | null; label: string }[] = [
  { status: null, label: 'All' },
  { status: 'PENDING_PAYMENT', label: 'Pending payment' },
  { status: 'PAID', label: 'Paid' },
  { status: 'PROCESSING', label: 'Processing' },
  { status: 'SHIPPED', label: 'Shipping' },
  { status: 'DELIVERED', label: 'Delivered' },
  { status: 'CANCELLED', label: 'Cancelled' },
]

/** Lý do huỷ BE ghi bằng mã (order_status_history.reason) → câu cho người mua */
const CANCEL_REASONS: Record<string, string> = {
  PAYMENT_HOLD_EXPIRED: 'Not paid within 15 minutes, so the items went back on sale.',
  CANCELLED_BY_BUYER: 'You cancelled this order.',
  CHECKOUT_CANCELLED_BY_BUYER: 'You cancelled this order before paying.',
}

/** Mã chưa có trong bảng (CHỮ_HOA_GẠCH_DƯỚI) thì không hiện, câu chữ thường (ví dụ lý do người huỷ nhập) thì giữ nguyên */
export const cancelReasonText = (reason: string | null | undefined): string | undefined =>
  !reason ? undefined : (CANCEL_REASONS[reason] ?? (/^[A-Z0-9_]+$/.test(reason) ? undefined : reason))

export const SELLER_CARRIER_OPTIONS = [
  { value: 'Giao Hàng Nhanh (GHN)', label: 'Giao Hàng Nhanh (GHN) — Recommended' },
  { value: 'Giao Hàng Tiết Kiệm (GHTK)', label: 'Giao Hàng Tiết Kiệm (GHTK)' },
  { value: 'Viettel Post', label: 'Viettel Post' },
] as const

export const SELLER_ORDER_TABS: { status: OrderStatus | null; label: string }[] = [
  { status: null, label: 'All' },
  { status: 'PAID', label: 'Awaiting confirmation' },
  { status: 'PROCESSING', label: 'Processing' },
  { status: 'SHIPPED', label: 'Shipped' },
  { status: 'DELIVERED', label: 'Delivered' },
  { status: 'CANCELLED', label: 'Cancelled' },
]

export const isOrderStatus = (value: string | null): value is OrderStatus => value !== null && value in ORDER_STATUS

/** "24 Oct 2026, 14:15" (vi: theo định dạng vi-VN) */
export const formatOrderDate = (iso: string, locale?: string) =>
  iso
    ? new Date(iso).toLocaleString((locale ?? i18n.language) === 'vi' ? 'vi-VN' : 'en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : ''
