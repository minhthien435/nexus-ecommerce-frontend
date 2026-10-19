// Mock của Catalog (API doc §4.1, NEX-201..203). Cùng tên hàm, tham số và kiểu trả về với catalog.api.ts.
import type { Category, Paginated, Product, ProductDetail, SearchProductsParams } from '@/types'
import { ApiError } from '../client/errors'
import { activeCategories, categoryIdsOf, normalizeText, toProductDetail, visibleProducts } from './catalogData'
import { paginate, sortItems } from './query'
import { mockDelay } from './store'

// GET /catalog/categories: cây danh mục tối đa 3 cấp
export async function getCategories(): Promise<Category[]> {
  await mockDelay()
  return activeCategories()
}

// GET /catalog/products?keyword&categoryId&minPrice&maxPrice&brand&rating&sort&page&limit
export async function searchProducts({
  keyword,
  categoryId,
  minPrice,
  maxPrice,
  brand,
  rating,
  sort,
  page = 1,
  limit = 20,
}: SearchProductsParams = {}): Promise<Paginated<Product>> {
  await mockDelay()
  let products = await visibleProducts()

  const words = normalizeText(keyword ?? '').split(/\s+/).filter(Boolean)
  if (words.length) {
    products = products.filter((p) => {
      const text = normalizeText([p.name, p.brand, toProductDetail(p).description].filter(Boolean).join(' '))
      return words.every((word) => text.includes(word))
    })
  }
  if (categoryId) {
    const ids = await categoryIdsOf(categoryId)
    products = products.filter((p) => ids.has(p.categoryId))
  }
  if (minPrice != null) products = products.filter((p) => p.price >= minPrice)
  if (maxPrice != null) products = products.filter((p) => p.price <= maxPrice)
  if (brand) products = products.filter((p) => p.brand?.toLowerCase() === brand.toLowerCase())
  if (rating) products = products.filter((p) => p.rating >= rating)

  return paginate(sortItems(products, sort ?? 'newest'), { page, limit })
}

// GET /catalog/products/:slug
export async function getProductBySlug(slug: string): Promise<ProductDetail> {
  await mockDelay()
  const product = (await visibleProducts()).find((p) => p.slug === slug)
  if (!product) throw new ApiError({ statusCode: 404, errorCode: 'RESOURCE_NOT_FOUND', message: 'Product not found.' })
  return toProductDetail(product)
}
