// Seller nhập nhiều sản phẩm bằng file CSV, đúng SellerBulkImportService của BE (ea3de23).
// File mẫu do FE tạo (utils/csv.ts): file của GET .../bulk/template (BE) dùng mã danh mục giả, bản FE điền mã danh mục thật.
import type { BulkImportResult } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

/**
 * POST /catalog/seller/products/bulk, multipart trường "file" (tối đa 5 MB) → { importedCount, errors }.
 * Lỗi cả file (400): INVALID_CSV (sai cột / hỏng file), EMPTY_CSV, ACTIVE_SHOP_REQUIRED, INVALID_FILE_TYPE.
 */
export async function importProducts(file: File): Promise<BulkImportResult> {
  const form = new FormData()
  form.append('file', file)
  const { data } = await http.post<BulkImportResult>(ENDPOINTS.sellerProducts.bulk, form)
  return data
}
