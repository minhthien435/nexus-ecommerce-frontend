// Sản phẩm của Seller mẫu (cùng dạng sellerProducts.api.ts), giữ trong bộ nhớ tới khi tải lại trang.
// Kiểm tra giống BE: kích hoạt cần ảnh chính + SKU đang bật, giá gốc >= giá bán, đúng 1 ảnh chính.
import type {
  Category,
  Paginated,
  Product,
  SellerProduct,
  SellerProductBody,
  SellerProductQuery,
  SellerProductStatus,
  SellerProductUpdateBody,
  SellerSku,
  SellerSkuBody,
  SellerSkuUpdateBody,
} from '@/types'
import { MIN_SKU_PRICE } from '@/constants/business'
import { ApiError } from '../client/errors'
import seedCategories from './seed/categories.json'
import seedProducts from './seed/products.json'
import { paginate } from './query'
import { mockDelay } from './store'

const categoryNames = new Map<string, string>()
const collect = (nodes: Category[]) =>
  nodes.forEach((c) => {
    categoryNames.set(c.id, c.name)
    collect(c.children ?? [])
  })
collect(seedCategories as Category[])

const STATUSES: SellerProductStatus[] = ['ACTIVE', 'ACTIVE', 'ACTIVE', 'DRAFT', 'HIDDEN']
let nextId = 1
const newId = (prefix: string) => `${prefix}-mock-${nextId++}`
const skuCodeOf = (name: string, attributes: Record<string, string>) =>
  [name, ...Object.values(attributes)]
    .join('-')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)

let products: SellerProduct[] = (seedProducts as Product[]).map((p, i) => {
  const twoVariants = i % 3 === 0
  const variants = twoVariants ? [{ color: 'Black' }, { color: 'Silver' }] : [{ variant: 'default' }]
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: null,
    brand: p.brand ?? null,
    status: STATUSES[i % STATUSES.length],
    isAuctionEligible: i % 4 === 0,
    categoryId: p.categoryId,
    categoryName: categoryNames.get(p.categoryId) ?? '',
    images: [{ url: p.imageUrl, sortOrder: 0, isPrimary: true }],
    skus: variants.map((attributes, v) => ({
      id: `${p.id}-sku-${v}`,
      skuCode: skuCodeOf(p.slug, attributes),
      attributes,
      price: p.price + v * 50000,
      originalPrice: p.originalPrice ?? null,
      weightGrams: 500,
      lengthCm: 20,
      widthCm: 15,
      heightCm: 10,
      isActive: true,
    })),
    attributes: null,
    createdAt: p.createdAt,
  }
})

const badRequest = (message: string) => new ApiError({ statusCode: 400, errorCode: 'BAD_REQUEST', message })

function find(id: string) {
  const product = products.find((p) => p.id === id)
  if (!product) throw new ApiError({ statusCode: 404, errorCode: 'NOT_FOUND', message: 'Product not found' })
  return product
}

function checkSku(body: SellerSkuUpdateBody, current?: SellerSku) {
  const price = body.price ?? current?.price ?? 0
  const original = body.originalPrice === undefined ? current?.originalPrice : body.originalPrice
  // Giá sàn như BE (CreateSkuDto / UpdateSkuDto: @Min(MIN_SKU_PRICE))
  if (price < MIN_SKU_PRICE || (original != null && original < MIN_SKU_PRICE)) throw badRequest(`price must not be less than ${MIN_SKU_PRICE}`)
  if (original != null && original < price) throw badRequest('Original price must be greater than or equal to the selling price')
}

function save(product: SellerProduct) {
  products = products.map((p) => (p.id === product.id ? product : p))
  return structuredClone(product)
}

export async function listProducts({ page = 1, limit = 20, status, search }: SellerProductQuery = {}): Promise<Paginated<SellerProduct>> {
  await mockDelay()
  const q = search?.trim().toLowerCase()
  const items = products.filter((p) => (!status || p.status === status) && (!q || p.name.toLowerCase().includes(q) || p.slug.includes(q)))
  return structuredClone(paginate(items, { page, limit }))
}

// Giống BE cb3a736: xem chi tiết nhận id hoặc slug (các thao tác sửa / xoá vẫn theo id)
export async function getProduct(idOrSlug: string): Promise<SellerProduct> {
  await mockDelay()
  return structuredClone(find(products.find((p) => p.slug === idOrSlug)?.id ?? idOrSlug))
}

export async function createProduct(body: SellerProductBody): Promise<SellerProduct> {
  await mockDelay()
  if (body.images.filter((i) => i.isPrimary).length !== 1) throw badRequest('A product needs exactly one main image')
  body.skus.forEach((sku) => checkSku(sku))
  const product: SellerProduct = {
    id: newId('prd'),
    name: body.name,
    slug: skuCodeOf(body.name, {}).toLowerCase(),
    description: body.description ?? null,
    brand: body.brand ?? null,
    status: 'DRAFT',
    isAuctionEligible: Boolean(body.isAuctionEligible),
    categoryId: body.categoryId,
    categoryName: categoryNames.get(body.categoryId) ?? '',
    images: body.images,
    skus: body.skus.map((sku) => ({ ...sku, id: newId('sku'), skuCode: skuCodeOf(body.name, sku.attributes), originalPrice: sku.originalPrice ?? null })),
    attributes: null,
    createdAt: new Date().toISOString(),
  }
  products = [product, ...products]
  return structuredClone(product)
}

export async function updateProduct(id: string, body: SellerProductUpdateBody): Promise<SellerProduct> {
  await mockDelay()
  const product = find(id)
  if (body.images && body.images.filter((i) => i.isPrimary).length !== 1) throw badRequest('A product needs exactly one main image')
  return save({
    ...product,
    ...body,
    categoryName: body.categoryId ? (categoryNames.get(body.categoryId) ?? '') : product.categoryName,
  })
}

export async function setProductStatus(id: string, status: SellerProductStatus): Promise<SellerProduct> {
  await mockDelay()
  const product = find(id)
  if (status === 'ACTIVE') {
    if (!product.images.some((i) => i.isPrimary)) throw badRequest('The product needs a main image before it can go live')
    if (!product.skus.some((s) => s.isActive)) throw badRequest('The product needs an active SKU before it can go live')
  }
  return save({ ...product, status })
}

export async function deleteProduct(id: string): Promise<void> {
  await mockDelay()
  find(id)
  products = products.filter((p) => p.id !== id)
}

export async function addSku(productId: string, body: SellerSkuBody): Promise<SellerSku> {
  await mockDelay()
  const product = find(productId)
  checkSku(body)
  const sku: SellerSku = { ...body, id: newId('sku'), skuCode: skuCodeOf(product.name, body.attributes), originalPrice: body.originalPrice ?? null }
  save({ ...product, skus: [...product.skus, sku] })
  return sku
}

export async function updateSku(id: string, body: SellerSkuUpdateBody): Promise<SellerSku> {
  await mockDelay()
  const product = products.find((p) => p.skus.some((s) => s.id === id))
  const current = product?.skus.find((s) => s.id === id)
  if (!product || !current) throw new ApiError({ statusCode: 404, errorCode: 'NOT_FOUND', message: 'SKU not found' })
  checkSku(body, current)
  const sku = { ...current, ...body, originalPrice: body.originalPrice === undefined ? current.originalPrice : body.originalPrice }
  save({ ...product, skus: product.skus.map((s) => (s.id === id ? sku : s)) })
  return sku
}

// BE không xoá hẳn: tắt SKU (isActive = false)
export async function deleteSku(id: string): Promise<void> {
  await updateSku(id, { isActive: false })
}
