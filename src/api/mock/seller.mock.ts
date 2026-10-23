// Sản phẩm của Seller và tạo phiên đấu giá mẫu (cùng dạng seller.api.ts), dùng khi BE chưa có ?sellerId= / POST /auctions.
// Không gắn với tài khoản thật: lấy vài sản phẩm trong seed, đánh dấu một số được đem đấu giá.
import type { CreateAuctionBody, CreatedAuction, Paginated, Product } from '@/types'
import seedProducts from './seed/products.json'
import { paginate } from './query'
import { mockDelay } from './store'

const products = (seedProducts as Product[]).slice(0, 12).map((p, i) => ({
  ...p,
  // Mỗi 4 sản phẩm có 1 sản phẩm không được đấu giá, để thấy trạng thái bị khoá trong danh sách chọn
  isAuctionEligible: i % 4 !== 3 && p.availableQuantity > 0,
}))

export async function getMyProducts(_sellerId: string): Promise<Paginated<Product>> {
  await mockDelay()
  return paginate(products, { page: 1, limit: 100 })
}

export async function createAuction(body: CreateAuctionBody): Promise<CreatedAuction> {
  await mockDelay()
  return { id: `auc-${Date.now()}`, status: 'SCHEDULED', ...body }
}
