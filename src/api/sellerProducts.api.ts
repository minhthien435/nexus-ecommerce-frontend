// Seller Hub: sản phẩm của chính Seller (FE-302). BE: NEX-203 (Khoa), cần role SELLER (ADMIN thấy mọi shop).
// Sản phẩm sửa qua /catalog/seller/products, biến thể (SKU) sửa riêng qua /catalog/products/:id/skus và /catalog/skus/:id.
import type {
  ApiEnvelope,
  Paginated,
  SellerProduct,
  SellerProductBody,
  SellerProductQuery,
  SellerProductStatus,
  SellerProductUpdateBody,
  SellerSku,
  SellerSkuBody,
  SellerSkuUpdateBody,
} from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

// BE trả entity: tiền là chuỗi "20100.00", ảnh và SKU chưa sắp xếp
interface RawSku {
  id: string
  skuCode: string
  attributes?: Record<string, string> | null
  variantAttributes?: Record<string, string> | null
  price: string | number
  originalPrice?: string | number | null
  weightGrams: number
  lengthCm: string | number
  widthCm: string | number
  heightCm: string | number
  isActive: boolean
}

interface RawProduct {
  id: string
  name: string
  slug: string
  description?: string | null
  brand?: string | null
  status: SellerProductStatus
  isAuctionEligible?: boolean
  categoryId: string
  category?: { id: string; name: string } | null
  images?: { url: string; sortOrder: number; isPrimary: boolean }[]
  skus?: RawSku[]
  attributes?: Record<string, unknown> | null
  createdAt: string
}

const toSku = (raw: RawSku): SellerSku => ({
  id: raw.id,
  skuCode: raw.skuCode,
  attributes: raw.attributes ?? raw.variantAttributes ?? {},
  price: Number(raw.price),
  // BE đọc cột NULL thành 0 (Number(null)); giá gốc 0 cũng vô nghĩa nên coi như không có
  originalPrice: Number(raw.originalPrice) > 0 ? Number(raw.originalPrice) : null,
  weightGrams: Number(raw.weightGrams),
  lengthCm: Number(raw.lengthCm),
  widthCm: Number(raw.widthCm),
  heightCm: Number(raw.heightCm),
  isActive: raw.isActive,
})

const toProduct = (raw: RawProduct): SellerProduct => ({
  id: raw.id,
  name: raw.name,
  slug: raw.slug,
  description: raw.description ?? null,
  brand: raw.brand ?? null,
  status: raw.status,
  isAuctionEligible: Boolean(raw.isAuctionEligible),
  categoryId: raw.categoryId,
  categoryName: raw.category?.name ?? '',
  images: [...(raw.images ?? [])]
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder)
    .map(({ url, sortOrder, isPrimary }) => ({ url, sortOrder, isPrimary })),
  skus: (raw.skus ?? []).map(toSku),
  attributes: raw.attributes ?? null,
  createdAt: raw.createdAt,
})

interface RawProductPage {
  items: RawProduct[]
  total: number
  page: number
  limit: number
}

// GET /catalog/seller/products?page&limit&status&search
export async function listProducts({ page = 1, limit = 20, status, search }: SellerProductQuery = {}): Promise<Paginated<SellerProduct>> {
  const { data }: ApiEnvelope<RawProductPage> = await http.get<RawProductPage>(ENDPOINTS.sellerProducts.list, {
    params: { page, limit, status, search: search || undefined },
  })
  const totalPages = Math.max(1, Math.ceil(data.total / data.limit))
  return {
    items: data.items.map(toProduct),
    meta: { page: data.page, limit: data.limit, totalItems: data.total, totalPages, hasNextPage: data.page < totalPages, hasPrevPage: data.page > 1 },
  }
}

export async function getProduct(id: string): Promise<SellerProduct> {
  const { data } = await http.get<RawProduct>(ENDPOINTS.sellerProducts.detail(id))
  return toProduct(data)
}

// BE luôn tạo ở DRAFT; muốn bán ngay thì gọi tiếp setProductStatus(id, 'ACTIVE')
export async function createProduct(body: SellerProductBody): Promise<SellerProduct> {
  const { data } = await http.post<RawProduct>(ENDPOINTS.sellerProducts.list, body)
  return toProduct(data)
}

export async function updateProduct(id: string, body: SellerProductUpdateBody): Promise<SellerProduct> {
  const { data } = await http.patch<RawProduct>(ENDPOINTS.sellerProducts.detail(id), body)
  return toProduct(data)
}

// ACTIVE cần: danh mục lá đang bật, có ảnh chính, có ít nhất 1 SKU đang bật (BE trả 400 nếu thiếu)
export async function setProductStatus(id: string, status: SellerProductStatus): Promise<SellerProduct> {
  const { data } = await http.patch<RawProduct>(ENDPOINTS.sellerProducts.status(id), { status })
  return toProduct(data)
}

// Xoá mềm: sản phẩm biến mất khỏi sàn, các SKU bị tắt
export async function deleteProduct(id: string): Promise<void> {
  await http.delete(ENDPOINTS.sellerProducts.detail(id))
}

export async function addSku(productId: string, body: SellerSkuBody): Promise<SellerSku> {
  const { data } = await http.post<RawSku>(ENDPOINTS.sellerProducts.skus(productId), body)
  return toSku(data)
}

export async function updateSku(id: string, body: SellerSkuUpdateBody): Promise<SellerSku> {
  const { data } = await http.patch<RawSku>(ENDPOINTS.sellerProducts.sku(id), body)
  return toSku(data)
}

export async function deleteSku(id: string): Promise<void> {
  await http.delete(ENDPOINTS.sellerProducts.sku(id))
}
