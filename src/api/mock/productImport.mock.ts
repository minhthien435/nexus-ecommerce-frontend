// Nhập CSV, bản mock: kiểm tra giống SellerBulkImportService của BE (cột, từng ô, danh mục lá, SKU trùng)
// rồi tạo sản phẩm DRAFT vào kho sản phẩm mẫu. Câu báo lỗi giữ đúng tiếng Anh của BE.
import { MIN_SKU_PRICE } from '@/constants/business'
import { BULK_IMPORT_COLUMNS, BULK_IMPORT_MAX_BYTES, BULK_IMPORT_REQUIRED } from '@/constants/shop'
import type { BulkImportError, BulkImportResult } from '@/types'
import { leafCategories, parseCsv } from '@/utils/csv'
import { ApiError } from '../client/errors'
import { allCategories } from './catalogData'
import { createProduct, listProducts } from './sellerProducts.mock'
import { mockDelay } from './store'

const badRequest = (errorCode: string, message: string) => new ApiError({ statusCode: 400, errorCode, message })

export async function importProducts(file: File): Promise<BulkImportResult> {
  await mockDelay()
  if (file.size > BULK_IMPORT_MAX_BYTES) throw new ApiError({ statusCode: 413, errorCode: 'PAYLOAD_TOO_LARGE', message: 'File too large' })
  const { header, rows } = parseCsv(await file.text())
  if (header.join(',') !== BULK_IMPORT_COLUMNS.join(',')) throw badRequest('INVALID_CSV', 'CSV headers do not match the import template')
  if (!rows.length) throw badRequest('EMPTY_CSV', 'CSV contains no data rows')

  const leaves = new Set(leafCategories(await allCategories()).map((c) => c.id))
  const existingSkus = new Set((await listProducts({ limit: 1000 })).items.flatMap((p) => p.skus.map((s) => s.skuCode.toUpperCase())))
  const fileSkus = rows.map((cells) => (cells[BULK_IMPORT_COLUMNS.indexOf('sku_code')] ?? '').trim().toUpperCase())
  const errors: BulkImportError[] = []

  const valid = rows.map((cells, index) => {
    const row = Object.fromEntries(BULK_IMPORT_COLUMNS.map((column, i) => [column, (cells[i] ?? '').trim()])) as Record<(typeof BULK_IMPORT_COLUMNS)[number], string>
    const rowNumber = index + 2 // dòng 1 là tiêu đề
    const before = errors.length
    const add = (field: string, message: string) => errors.push({ row: rowNumber, field, message })
    for (const field of BULK_IMPORT_REQUIRED) if (!row[field]) add(field, 'Field is required')
    const decimal = (field: keyof typeof row, min: number, max: number) => {
      const value = Number(row[field])
      if (!Number.isFinite(value) || value < min || value > max) add(field, `Must be a number between ${min} and ${max}`)
      if (Number.isFinite(value) && !/^\d+(?:\.\d{1,2})?$/.test(row[field])) add(field, 'Must have at most 2 decimal places')
      return value
    }
    const price = decimal('price', MIN_SKU_PRICE, Number.MAX_SAFE_INTEGER)
    const originalPrice = row.original_price ? decimal('original_price', MIN_SKU_PRICE, Number.MAX_SAFE_INTEGER) : null
    const stock = decimal('stock', 0, 2_147_483_647)
    const weight = decimal('weight_grams', 1, 2_147_483_647)
    const [length, width, height] = (['length_cm', 'width_cm', 'height_cm'] as const).map((field) => decimal(field, 0.01, 999_999.99))
    if (!Number.isInteger(stock)) add('stock', 'Must be an integer')
    if (!Number.isInteger(weight)) add('weight_grams', 'Must be an integer')
    if (originalPrice !== null && originalPrice < price) add('original_price', 'Must be greater than or equal to price')
    if (!leaves.has(row.category_id)) add('category_id', 'Category must be an active leaf category')
    const bool = row.is_auction_eligible.toLowerCase()
    if (!['true', 'false'].includes(bool)) add('is_auction_eligible', 'Must be true or false')
    const sku = row.sku_code.toUpperCase()
    if (sku && (existingSkus.has(sku) || fileSkus.indexOf(sku) !== index)) add('sku_code', 'SKU code is duplicated or already exists')
    const urls = row.image_urls.split(';').map((url) => url.trim()).filter(Boolean)
    if (urls.length > 20) add('image_urls', 'Must contain at most 20 URLs')
    for (const url of urls) if (!/^https?:\/\/\S+$/i.test(url)) add('image_urls', `Invalid URL: ${url}`)
    if (errors.length > before) return null
    return { row, price, originalPrice, weight, length, width, height, urls, auction: stock > 0 && bool === 'true' }
  })

  let importedCount = 0
  for (const item of valid) {
    if (!item) continue
    const { row } = item
    await createProduct({
      categoryId: row.category_id,
      name: row.name,
      description: row.description || null,
      brand: row.brand || null,
      isAuctionEligible: item.auction,
      images: item.urls.map((url, i) => ({ url, sortOrder: i, isPrimary: i === 0 })),
      skus: [
        {
          attributes: {},
          price: item.price,
          ...(item.originalPrice !== null && { originalPrice: item.originalPrice }),
          weightGrams: item.weight,
          lengthCm: item.length,
          widthCm: item.width,
          heightCm: item.height,
          isActive: true,
        },
      ],
    })
    importedCount++
  }
  return { importedCount, errors }
}
