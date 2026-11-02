// Seller nhập nhiều sản phẩm bằng file CSV (kế hoạch Seller Shop §2.4, hợp đồng §4.4). BE CHƯA CÓ.
// Tách khỏi sellerProducts.api để BE chưa có route này thì chỉ khung nhập CSV hiện "Sample data",
// không kéo cả trang sản phẩm thật sang dữ liệu mẫu (nhãn tính theo module, xem withSampleFallback).
// File mẫu do FE tạo (utils/csv.ts, đúng cột §2.4.B), không cần API tải mẫu.
import type { BulkImportResult } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

// POST /catalog/seller/products/bulk, multipart trường "file" → báo cáo dòng thành công / lỗi
export async function importProducts(file: File): Promise<BulkImportResult> {
  const form = new FormData()
  form.append('file', file)
  const { data } = await http.post<BulkImportResult>(ENDPOINTS.sellerProducts.bulk, form)
  return { ...data, errors: data.errors ?? [] }
}
