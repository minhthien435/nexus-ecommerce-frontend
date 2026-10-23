import type { OrderStatus } from '@/types'

// Hiển thị trạng thái đơn hàng (máy trạng thái NEX-301.2 / BR-04). Màu theo DESIGN.md: chờ trả tiền dùng amber,
// đang chạy dùng xanh dương, xong dùng xanh lá, huỷ dùng đỏ.
export const ORDER_STATUS: Record<OrderStatus, { label: string; icon: string; pill: string }> = {
  PENDING_PAYMENT: { label: 'Pending payment', icon: 'schedule', pill: 'border-amber/40 bg-amber/10 text-amber-on-white' },
  PAID: { label: 'Paid', icon: 'payments', pill: 'border-tertiary/30 bg-tertiary/10 text-tertiary' },
  PROCESSING: { label: 'Processing', icon: 'inventory_2', pill: 'border-tertiary/30 bg-tertiary/10 text-tertiary' },
  SHIPPED: { label: 'Shipping', icon: 'local_shipping', pill: 'border-tertiary/30 bg-tertiary/10 text-tertiary' },
  DELIVERED: { label: 'Delivered', icon: 'check_circle', pill: 'border-success/30 bg-success/10 text-success' },
  CANCELLED: { label: 'Cancelled', icon: 'cancel', pill: 'border-danger/30 bg-danger/10 text-danger' },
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

export const isOrderStatus = (value: string | null): value is OrderStatus => value !== null && value in ORDER_STATUS

/** "24 Oct 2026, 14:15" */
export const formatOrderDate = (iso: string) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''
