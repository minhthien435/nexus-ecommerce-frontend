// Hàm đọc dữ liệu catalog dùng chung cho landing.mock, catalog.mock và cart.mock
import type { Category, Product, ProductDetail, ProductSku, ProductSpec } from '@/types'
import { isVisibleToBuyers } from '@/utils/product'
import { dealSkuOf, mockSkuFlashDeal } from './flashDealData'
import { allShops } from './shopData'
import { resource } from './store'
import productDetails from './seed/productDetails.json'

interface DetailSeed {
  description?: string
  images?: string[]
  specs?: ProductSpec[]
  skus?: ProductSku[]
}
const DETAILS = productDetails as Record<string, DetailSeed>

// Sản phẩm chưa khai báo SKU trong seed thì có 1 SKU mặc định, id trùng id sản phẩm
const defaultSku = (product: Product): ProductSku => ({
  id: product.id,
  skuCode: product.slug.toUpperCase(),
  attributes: {},
  price: product.price,
  originalPrice: product.originalPrice,
  availableQuantity: product.status === 'OUT_OF_STOCK' ? 0 : product.availableQuantity,
})

// GET /catalog/products/:slug: ghép sản phẩm với mô tả, gallery (tối đa 5 ảnh), thông số và SKU còn bán
export function toProductDetail(product: Product): ProductDetail {
  const seed = DETAILS[product.id] ?? {}
  const baseSkus = seed.skus?.length ? seed.skus : [defaultSku(product)]
  // Sản phẩm deal: SKU rẻ nhất còn hàng có Flash Deal của đợt đang chạy (như GET /catalog/products/:slug của BE-FD-02)
  const dealSku = product.isDeal ? dealSkuOf(baseSkus) : undefined
  const skus = baseSkus.map((sku) => {
    const activeFlashDeal = mockSkuFlashDeal(product, sku, dealSku)
    return activeFlashDeal ? { ...sku, activeFlashDeal } : sku
  })
  const availableQuantity = product.status === 'OUT_OF_STOCK' ? 0 : skus.reduce((sum, sku) => sum + sku.availableQuantity, 0)
  const shop = allShops().find((s) => s.productSellerId === product.seller.id)
  return {
    ...product,
    availableQuantity,
    shopId: shop?.id ?? null,
    shopSlug: shop?.slug ?? null,
    description: seed.description ?? null,
    images: [...new Set([product.imageUrl, ...(seed.images ?? [])])].slice(0, 5),
    specs: seed.specs ?? [],
    skus,
  }
}

/**
 * Tìm SKU theo id (giỏ hàng lưu skuId). SKU mặc định có id trùng id sản phẩm.
 * Nút "Add to cart" trên thẻ sản phẩm chỉ biết id sản phẩm: khi đó lấy SKU rẻ nhất còn hàng của sản phẩm.
 */
export async function findSkuById(skuId: string): Promise<{ product: Product; sku: ProductSku } | null> {
  for (const product of await resource('products').all()) {
    const { skus } = toProductDetail(product)
    const sku =
      skus.find((s) => s.id === skuId) ??
      (product.id === skuId
        ? ([...skus].sort((a, b) => a.price - b.price).find((s) => s.availableQuantity > 0) ?? skus[0])
        : undefined)
    if (sku) return { product, sku }
  }
  return null
}

// BR-03.1: người mua chỉ thấy sản phẩm ACTIVE và OUT_OF_STOCK (ẩn DRAFT, ARCHIVED)
export async function visibleProducts() {
  return (await resource('products').all()).filter(isVisibleToBuyers)
}

export async function allCategories() {
  return resource('categories').all()
}

// Cây người mua thấy: bỏ danh mục đang ẩn (isActive = false) cùng nhánh con của nó
export async function activeCategories(): Promise<Category[]> {
  const keep = (nodes: Category[]): Category[] =>
    nodes.filter((n) => n.isActive !== false).map((n) => (n.children ? { ...n, children: keep(n.children) } : n))
  return keep(await allCategories())
}

function findCategory(nodes: Category[], id: string): Category | undefined {
  for (const node of nodes) {
    if (node.id === id) return node
    const found = findCategory(node.children ?? [], id)
    if (found) return found
  }
}

const descendantIds = (node: Category): string[] => [node.id, ...(node.children ?? []).flatMap(descendantIds)]

// id của danh mục cùng mọi danh mục con, cháu (NEX-202 AC-2: lọc danh mục cha gồm cả danh mục con)
export async function categoryIdsOf(categoryId: string) {
  const node = findCategory(await allCategories(), categoryId)
  return new Set(node ? descendantIds(node) : [categoryId])
}

// Bỏ dấu, chữ thường để tìm "ca phe" ra "Cà Phê" (NEX-202 AC-1: tìm không dấu / có dấu)
export const normalizeText = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()
