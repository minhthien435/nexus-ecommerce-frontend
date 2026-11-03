// PayOS giả để chạy thử luồng FE-305 không cần BE. Trả 1 chuỗi VietQR mẫu để trang thanh toán vẽ mã QR; "ngân hàng xác nhận"
// sau 8 giây (giả webhook: đơn thành PAID). checkoutUrl = trang kết quả của FE kèm đúng tham số PayOS gắn khi quay về.
import { ROUTES } from '@/constants/routes'
import type { PayosLinkBody, PayosPaymentLink } from '../payments.api'
import { getOrder, markOrderPaid } from './orders.mock'
import { mockDelay } from './store'

const BANK_CONFIRM_MS = 8000
// Mỗi đơn 1 link, giống BE: gọi lại thì trả link cũ, không hẹn "xác nhận" thêm lần nữa
const links = new Map<string, PayosPaymentLink>()

export async function createPayosLink(body: PayosLinkBody): Promise<PayosPaymentLink> {
  await mockDelay()
  const existing = links.get(body.orderId)
  if (existing) return existing
  const order = await getOrder(body.orderId)
  const orderCode = Date.now() % 1_000_000_000
  const query = new URLSearchParams({ code: '00', id: `mock-${orderCode}`, cancel: 'false', status: 'PAID', orderCode: String(orderCode) })
  const link: PayosPaymentLink = {
    paymentId: `pay-${orderCode}`,
    orderId: order.id,
    orderCode,
    paymentLinkId: `mock-${orderCode}`,
    checkoutUrl: `${window.location.origin}${ROUTES.checkoutPaymentResult}?${query}`,
    // Chuỗi VietQR mẫu (không chuyển được tiền thật)
    qrCode: `00020101021238570010A000000727012700069704220113NEXUSMOCK${orderCode}0208QRIBFTTA53037045404${order.totalAmount}5802VN62150811${order.orderCode}6304ABCD`,
    amount: order.totalAmount,
    currency: 'VND',
    status: 'PENDING',
  }
  links.set(order.id, link)
  setTimeout(() => markOrderPaid(order.id), BANK_CONFIRM_MS)
  return link
}
