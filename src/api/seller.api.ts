// Khu Seller gọi BE thật (FE-307: tạo phiên đấu giá, NEX-303.1). Cần role SELLER (BE kiểm tra).
import type { AuctionStatus, CreateAuctionBody, CreatedAuction, Paginated, Product } from '@/types'
import { searchProducts } from './catalog.api'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

// GET /catalog/products?sellerId= (biên bản FE-BE 23/10, điểm 9). sellerId lấy từ id tài khoản Seller:
// catalog.products.seller_id, chờ BE xác nhận là id user chứ không phải id hồ sơ shop riêng.
export async function getMyProducts(sellerId: string): Promise<Paginated<Product>> {
  return searchProducts({ sellerId, page: 1, limit: 100 })
}

interface RawAuction {
  id: string
  productId?: string
  status?: AuctionStatus
  startPrice?: number | string
  bidStep?: number | string
  startTime?: string
  endTime?: string
}

// POST /auctions (Seller tạo phiên). Dạng response chưa có mẫu: đoán theo bảng auction.auctions, có Swagger thì đối chiếu
export async function createAuction(body: CreateAuctionBody): Promise<CreatedAuction> {
  const { data } = await http.post<RawAuction>(ENDPOINTS.auction.create, body)
  return {
    id: data.id,
    productId: data.productId ?? body.productId,
    status: data.status ?? 'SCHEDULED',
    startPrice: Number(data.startPrice ?? body.startPrice),
    bidStep: Number(data.bidStep ?? body.bidStep),
    startTime: data.startTime ?? body.startTime,
    endTime: data.endTime ?? body.endTime,
  }
}
