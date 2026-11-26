// Catalog gọi BE thật (API doc §4.1, NEX-201..203).
// Mọi chỗ đọc dữ liệu BE nằm trong toProduct / toSku / toProductDetail bên dưới: BE đổi JSON thì chỉ sửa ở đây.
// JSON thật (BE product-search.service.ts):
//   danh sách: { id, categoryId, name, slug, brand, isAuctionEligible, minimumPrice, currency, primaryImageUrl, createdAt }
//   chi tiết:  { id, sellerId, categoryId, name, slug, description, brand, attributes, images: [{ url, isPrimary }],
//                skus: [{ id, skuCode, variantAttributes, price, currency, availableQuantity }] }
// Giá là chuỗi ("5890000.00"). Danh sách chưa có tồn kho, đánh giá, đã bán, người bán.
import type {
  ApiEnvelope,
  Category,
  Paginated,
  PaginationMeta,
  Product,
  ProductDetail,
  ProductSku,
  ProductSpec,
  SearchProductsParams,
} from '@/types'
import { toSkuFlashDeal, type RawSkuFlashDeal } from '@/utils/flashDeal'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

// ---- Danh mục (NEX-201: BE trả thêm level, sortOrder, isActive, parentId) ----

interface CategoryNode extends Category {
  sortOrder?: number
  isActive?: boolean
  children?: CategoryNode[]
}

const toCategories = (nodes: CategoryNode[] = []): Category[] =>
  nodes
    .filter((node) => node.isActive !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map(({ id, name, nameVi, slug, icon, productCount, children }) => ({
      id,
      name,
      nameVi: nameVi ?? null,
      slug,
      icon,
      productCount,
      children: children?.length ? toCategories(children) : undefined,
    }))

export async function getCategories() {
  const { data } = await http.get<CategoryNode[]>(ENDPOINTS.catalog.categories, { auth: false })
  return toCategories(data)
}

// In-flight deduplication caches (khử trùng lặp request do React StrictMode hoặc gọi đồng thời)
const productInFlight = new Map<string, Promise<ProductDetail>>()
const searchInFlight = new Map<string, Promise<Paginated<Product>>>()

// ---- Sản phẩm ----

type RawImage = string | { url?: string; imageUrl?: string; isPrimary?: boolean }

interface RawSku extends Partial<Omit<ProductSku, 'attributes' | 'activeFlashDeal'>> {
  attributes?: Record<string, string>
  variantAttributes?: Record<string, string>
  stock?: number
  /** BE-FD-02: Flash Deal đang chạy của SKU */
  activeFlashDeal?: RawSkuFlashDeal | null
}

interface RawProduct extends Partial<Omit<ProductDetail, 'images' | 'skus' | 'shopId' | 'shopSlug'>> {
  shopId?: string | null
  shopSlug?: string | null
  images?: RawImage[]
  skus?: RawSku[]
  thumbnailUrl?: string
  minPrice?: number
  minimumPrice?: number | string | null
  primaryImageUrl?: string | null
  ratingAvg?: number | string | null
  sellerId?: string
  /** Thông số của sản phẩm, ví dụ { "Battery life": "30 hours" } */
  attributes?: Record<string, unknown> | null
}

// Danh sách của BE chưa trả tồn kho: coi như còn hàng, trang chi tiết mới kiểm tra theo tồn kho của từng SKU
const UNKNOWN_STOCK = 99

const imageUrlOf = (image: RawImage | undefined) =>
  typeof image === 'string' ? image : (image?.url ?? image?.imageUrl ?? '')

const toSku = (raw: RawSku): ProductSku => ({
  id: raw.id ?? '',
  skuCode: raw.skuCode ?? '',
  attributes: raw.attributes ?? raw.variantAttributes ?? {},
  price: Number(raw.price ?? 0),
  originalPrice: raw.originalPrice != null ? Number(raw.originalPrice) : null,
  availableQuantity: raw.availableQuantity ?? raw.stock ?? 0,
  imageUrl: raw.imageUrl ?? null,
  currency: raw.currency ?? undefined,
  activeFlashDeal: toSkuFlashDeal(raw.activeFlashDeal),
})

function toProduct(raw: RawProduct): Product {
  const skus = (raw.skus ?? []).map(toSku)
  const images = raw.images ?? []
  const primary = images.find((img) => typeof img !== 'string' && img.isPrimary) ?? images[0]
  // NEX-202 AC-2: giá sản phẩm là giá SKU thấp nhất (đọc minimumPrice từ BE nếu có)
  const price = Number(raw.price ?? raw.minimumPrice ?? raw.minPrice ?? (skus.length ? Math.min(...skus.map((s) => s.price)) : 0))
  // Danh sách: BE trả minimumPrice null (và defaultSkuId null) khi không SKU nào còn bán: hết hàng, không hiện giá 0₫
  const noSellableSku = raw.minimumPrice === null && raw.price == null && !skus.length
  const originalPrice = raw.originalPrice != null ? Number(raw.originalPrice) : null
  return {
    id: raw.id ?? '',
    slug: raw.slug ?? '',
    name: raw.name ?? '',
    brand: raw.brand ?? null,
    currency: raw.currency ?? skus[0]?.currency,
    imageUrl: raw.imageUrl ?? raw.primaryImageUrl ?? (imageUrlOf(primary) || raw.thumbnailUrl) ?? '',
    price,
    originalPrice,
    discountPercent:
      raw.discountPercent ?? (originalPrice && originalPrice > price ? Math.round((1 - price / originalPrice) * 100) : 0),
    rating: Number(raw.rating ?? raw.ratingAvg ?? 0),
    reviewCount: Number(raw.reviewCount ?? 0),
    soldCount: raw.soldCount ?? 0,
    availableQuantity: noSellableSku
      ? 0
      : (raw.availableQuantity ?? (skus.length ? skus.reduce((sum, s) => sum + s.availableQuantity, 0) : UNKNOWN_STOCK)),
    freeShipping: raw.freeShipping ?? false,
    categoryId: raw.categoryId ?? '',
    // BE trả sẵn { id, name, slug } (cả danh sách lẫn chi tiết): breadcrumb và bộ lọc đọc tên từ đây, khỏi gọi /categories
    category: raw.category ?? null,
    defaultSkuId: raw.defaultSkuId ?? null,
    // BE mới trả sellerId, chưa có tên shop / uy tín: shopName rỗng thì trang chi tiết ẩn thẻ người bán
    seller: raw.seller ?? { id: raw.sellerId ?? '', shopName: '', trustLevel: 'STANDARD', reputationScore: 0 },
    isFeatured: raw.isFeatured ?? false,
    isAuctionEligible: raw.isAuctionEligible ?? false,
    isDeal: raw.isDeal ?? false,
    isNew: raw.isNew ?? false,
    dealSoldPercent: raw.dealSoldPercent ?? null,
    status: noSellableSku ? 'OUT_OF_STOCK' : (raw.status ?? 'ACTIVE'),
    createdAt: raw.createdAt ?? '',
  }
}

const toSpecs = (attributes: RawProduct['attributes']): ProductSpec[] =>
  Object.entries(attributes ?? {})
    .filter(([, value]) => value !== null && value !== undefined && typeof value !== 'object')
    .map(([label, value]) => ({ label, value: String(value) }))

function toProductDetail(raw: RawProduct): ProductDetail {
  const product = toProduct(raw)
  const skus = (raw.skus ?? []).map(toSku)
  return {
    ...product,
    shopId: raw.shopId ?? null,
    shopSlug: raw.shopSlug ?? null,
    description: raw.description ?? null,
    images: [...new Set([product.imageUrl, ...(raw.images ?? []).map(imageUrlOf)].filter(Boolean))].slice(0, 5),
    specs: raw.specs ?? toSpecs(raw.attributes),
    // BE trả skus: [] khi không SKU nào còn bán: giữ rỗng để trang báo "Currently unavailable" (trước đây bịa SKU giá 0₫, 99 cái).
    // Chỉ khi BE không gửi trường skus mới coi cả sản phẩm là 1 SKU.
    skus: raw.skus
      ? skus
      : [
          {
            id: product.id,
            skuCode: product.slug,
            attributes: {},
            price: product.price,
            originalPrice: product.originalPrice,
            availableQuantity: product.availableQuantity,
          },
        ],
  }
}

// BE chưa lọc theo số sao (không có `rating` trong SearchProductsQueryDto, gửi lên sẽ bị 400): không gửi.
// Trang tìm kiếm cũng ẩn bộ lọc này, xem CATALOG_FILTERS.
export async function searchProducts({ page = 1, limit = 20, rating: _rating, ...filters }: SearchProductsParams = {}): Promise<Paginated<Product>> {
  const cacheKey = JSON.stringify({ page, limit, ...filters })
  const inFlight = searchInFlight.get(cacheKey)
  if (inFlight) return inFlight

  const execute = (async () => {
    try {
      const { data, meta, facets }: ApiEnvelope<RawProduct[]> = await http.get<RawProduct[]>(ENDPOINTS.catalog.products, {
        params: { ...filters, page, limit },
        auth: false,
      })
      const m = (meta ?? {}) as Partial<PaginationMeta>
      const totalPages = m.totalPages ?? 1
      return {
        items: data.map(toProduct),
        facets,
        meta: {
          page: m.page ?? page,
          limit: m.limit ?? limit,
          totalItems: m.totalItems ?? data.length,
          totalPages,
          // NEX-202 AC-4 chỉ ghi page, limit, totalItems, totalPages: tự tính 2 cờ còn lại nếu BE không gửi
          hasNextPage: m.hasNextPage ?? (m.page ?? page) < totalPages,
          hasPrevPage: m.hasPrevPage ?? (m.page ?? page) > 1,
        },
      }
    } finally {
      searchInFlight.delete(cacheKey)
    }
  })()

  searchInFlight.set(cacheKey, execute)
  return execute
}

export async function getProductBySlug(slug: string): Promise<ProductDetail> {
  const normalizedSlug = slug.trim().toLowerCase()
  const inFlight = productInFlight.get(normalizedSlug)
  if (inFlight) return inFlight

  const execute = (async () => {
    try {
      const { data } = await http.get<RawProduct>(ENDPOINTS.catalog.product(slug), { auth: false })
      return toProductDetail(data)
    } finally {
      productInFlight.delete(normalizedSlug)
    }
  })()

  productInFlight.set(normalizedSlug, execute)
  return execute
}
