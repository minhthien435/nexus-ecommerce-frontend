// Nhập CSV, bản mock: kiểm tra từng dòng theo luật kế hoạch §2.4.C rồi tạo sản phẩm (đang bán) vào kho sản phẩm mẫu.
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import { BULK_IMPORT_MAX_BYTES, BULK_IMPORT_REQUIRED } from '@/constants/shop'
import type { BulkImportError, BulkImportResult, Category } from '@/types'
import { parseCsv } from '@/utils/csv'
import { ApiError } from '../client/errors'
import { allCategories } from './catalogData'
import { createProduct, setProductStatus } from './sellerProducts.mock'
import { mockDelay } from './store'

const flatten = (nodes: Category[]): Category[] => nodes.flatMap((c) => [c, ...flatten(c.children ?? [])])

export async function importProducts(file: File): Promise<BulkImportResult> {
  await mockDelay()
  if (file.size > BULK_IMPORT_MAX_BYTES) throw new ApiError({ statusCode: 413, errorCode: 'FILE_TOO_LARGE', message: 'The file is larger than 5 MB' })
  const { header, rows } = parseCsv(await file.text())
  const missing = BULK_IMPORT_REQUIRED.filter((column) => !header.includes(column))
  if (missing.length) throw new ApiError({ statusCode: 400, errorCode: 'INVALID_TEMPLATE', message: `Missing columns: ${missing.join(', ')}` })

  const categories = flatten(await allCategories())
  const errors: BulkImportError[] = []
  const seenSkus = new Set<string>()
  let importedCount = 0
  for (const [index, cells] of rows.entries()) {
    const row = Object.fromEntries(header.map((column, i) => [column, (cells[i] ?? '').trim()]))
    const rowNumber = index + 2 // dòng 1 là tiêu đề
    const fail = (reason: string) => errors.push({ row: rowNumber, skuCode: row.sku_code ?? '', reason })
    const category = categories.find((c) => c.slug === row.category_slug)
    const price = Number(row.price)
    const stock = Number(row.stock)
    const weight = Number(row.weight_grams)
    if (row.name.length < 3) fail('Name needs at least 3 characters')
    else if (!category) fail(`Category "${row.category_slug}" does not exist`)
    else if (!row.sku_code) fail('SKU code is required')
    else if (seenSkus.has(row.sku_code.toLowerCase())) fail(`SKU code "${row.sku_code}" appears twice in this file`)
    else if (!Number.isInteger(price) || price <= 0) fail('Price must be a whole number above 0')
    else if (!Number.isInteger(stock) || stock < 0) fail('Stock must be a whole number, 0 or more')
    else if (!Number.isInteger(weight) || weight <= 0) fail('Weight must be a whole number of grams above 0')
    else {
      seenSkus.add(row.sku_code.toLowerCase())
      const urls = (row.image_urls ?? '').split(/[;,]\s*/).filter(Boolean).slice(0, 5)
      const original = Number(row.original_price)
      if (original > 0 && original < price) {
        fail('Original price must be at least the price')
        continue
      }
      const product = await createProduct({
        categoryId: category.id,
        name: row.name,
        description: row.description || null,
        brand: row.brand || null,
        isAuctionEligible: row.is_auction_eligible === 'true' && stock > 0,
        images: (urls.length ? urls : [FALLBACK_PRODUCT_IMAGE]).map((url, i) => ({ url, sortOrder: i, isPrimary: i === 0 })),
        skus: [
          {
            attributes: { Variant: 'Default' },
            price,
            ...(original > 0 && { originalPrice: original }),
            weightGrams: weight,
            lengthCm: 10,
            widthCm: 10,
            heightCm: 10,
            isActive: true,
          },
        ],
      })
      await setProductStatus(product.id, 'ACTIVE')
      importedCount++
    }
  }
  return { totalRows: rows.length, importedCount, failedCount: errors.length, errors }
}
