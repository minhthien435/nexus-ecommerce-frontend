import { ordersApi } from '@/api'
import type { ChatConversation, ChatRole, Order } from '@/types'

/** Vai trò của mình trong 1 hội thoại: BE trả sẵn `myRole` (78915e9) */
export const chatRoleOf = (conversation: Pick<ChatConversation, 'myRole'>): ChatRole => conversation.myRole

/**
 * shopId của đơn hàng để mở chat với shop kèm thẻ đơn (openShopChat({ shopId, orderNumber })).
 * BE trả `shopId` trong cả danh sách lẫn chi tiết đơn của người mua (78915e9). Dòng danh sách thiếu (bản ghi cũ /
 * mock) thì lấy chi tiết đơn. Không có thì trả null: nơi gọi báo lỗi thân thiện.
 */
export async function resolveOrderShopId(order: Order): Promise<string | null> {
  if (order.shopId) return order.shopId
  if (!order.id) return null
  const detail = await ordersApi.getOrder(order.id)
  return detail.shopId ?? null
}
