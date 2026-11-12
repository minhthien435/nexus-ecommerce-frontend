import { catalogApi, ordersApi, shopsApi } from '@/api'
import type { ChatConversation, ChatRole, Order } from '@/types'

/**
 * Vai trò của mình trong 1 hội thoại. BE (8f1c2d9) chưa gửi trường vai trò: \`buyer\` chỉ có khi mình là người bán,
 * nên có \`buyer\` → SELLER, không có → BUYER. BE thêm myRole thì đọc thẳng trường đó ở đây.
 */
export const chatRoleOf = (conversation: Pick<ChatConversation, 'buyer'>): ChatRole =>
  conversation.buyer ? 'SELLER' : 'BUYER'

const sellerShopCache = new Map<string, string>()

/**
 * Tìm shopId của đơn hàng để mở chat với shop kèm thẻ đơn (openShopChat({ shopId, orderNumber })):
 * 1. Đọc thẳng order.shopId nếu có sẵn (mock hoặc khi BE trả kèm shopId).
 * 2. Nếu có order.shopSlug thì gọi shopsApi.getShop(shopSlug).
 * 3. Nếu BE chỉ trả sellerId + items: tra sản phẩm đầu tiên trong đơn qua catalogApi, chỉ nhận sản phẩm cùng sellerId,
 *    lấy shopId rồi cache theo sellerId. Không khớp người bán thì trả null (nút báo lỗi thân thiện).
 */
export async function resolveOrderShopId(order: Order): Promise<string | null> {
  if (order.shopId) return order.shopId
  if (order.sellerId && sellerShopCache.has(order.sellerId)) {
    return sellerShopCache.get(order.sellerId)!
  }
  if (order.shopSlug) {
    const shop = await shopsApi.getShop(order.shopSlug)
    if (order.sellerId) sellerShopCache.set(order.sellerId, shop.id)
    return shop.id
  }

  let items = order.items
  if (items.length === 0 && order.id) {
    const detail = await ordersApi.getOrder(order.id)
    if (detail.shopId) {
      if (order.sellerId) sellerShopCache.set(order.sellerId, detail.shopId)
      return detail.shopId
    }
    items = detail.items
  }

  // Tạm thời khi BE chưa trả shopId trong đơn: tìm sản phẩm theo tên rồi CHỈ nhận kết quả đúng người bán của đơn.
  // Không đoán theo tên / kết quả đầu tiên: 2 shop bán sản phẩm trùng tên thì mở chat nhầm shop. Không chắc thì trả null.
  const firstProductName = items[0]?.productName?.trim()
  if (!firstProductName || !order.sellerId) return null

  const searchPage = await catalogApi.searchProducts({ keyword: firstProductName, limit: 10 })
  const match = searchPage.items.find((p) => p.seller.id === order.sellerId)
  if (!match?.slug) return null

  const detail = await catalogApi.getProductBySlug(match.slug)
  let shopId = detail.shopId ?? null
  if (!shopId && detail.shopSlug) {
    const shop = await shopsApi.getShop(detail.shopSlug)
    shopId = shop.id
  }
  if (shopId && order.sellerId) {
    sellerShopCache.set(order.sellerId, shopId)
  }
  return shopId
}
