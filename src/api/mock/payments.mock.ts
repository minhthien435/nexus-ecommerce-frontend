// PayOS giả để chạy thử luồng FE-305 không cần BE: "trang PayOS" là luôn trang kết quả của FE, kèm đúng các tham số
// PayOS gắn khi đưa người dùng quay về (code, id, cancel, status, orderCode). Đơn được coi như đã trả ngay (giả webhook).
import { ROUTES } from '@/constants/routes'
import type { PayosLinkBody, PayosPaymentLink } from '../payments.api'
import { getOrder, markOrderPaid } from './orders.mock'
import { mockDelay } from './store'

export async function createPayosLink(body: PayosLinkBody): Promise<PayosPaymentLink> {
  await mockDelay()
  const order = await getOrder(body.orderId)
  const orderCode = Date.now() % 1_000_000_000
  markOrderPaid(order.id)
  const query = new URLSearchParams({ code: '00', id: `mock-${orderCode}`, cancel: 'false', status: 'PAID', orderCode: String(orderCode) })
  return {
    paymentId: `pay-${orderCode}`,
    orderId: order.id,
    orderCode,
    paymentLinkId: `mock-${orderCode}`,
    checkoutUrl: `${window.location.origin}${ROUTES.checkoutPaymentResult}?${query}`,
    qrCode: '',
    amount: order.totalAmount,
    currency: 'VND',
    status: 'PENDING',
  }
}
