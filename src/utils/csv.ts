import { BULK_IMPORT_COLUMNS } from '@/constants/shop'
import type { Category } from '@/types'
import { localizedCategoryName } from './category'

// BOM ở đầu file để Excel mở đúng tiếng Việt (UTF-8)
const BOM = '﻿'

// 2 dòng ví dụ, đúng thứ tự BULK_IMPORT_COLUMNS. category_id điền mã danh mục thật khi tạo file
const sampleRows = (categoryId: string) => [
  ['Bộ Ấm Chén Men Hỏa Biến Bát Tràng', 'Bộ ấm chén men hỏa biến nung 1300 độ C', categoryId, 'Bát Tràng', 'BT-HB-01', '650000', '800000', '50', '1500', '30', '20', '15', 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61', 'true'],
  ['Bình Hoa Gốm Chu Đậu', 'Bình hoa họa tiết chim hoa lam cổ điển', categoryId, 'Chu Đậu', 'CD-BH-02', '1200000', '', '20', '3000', '25', '25', '40', 'https://images.unsplash.com/photo-1612196808214-b8e1d6145a8c', 'false'],
]

const escapeCell = (value: string) => (/[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)
const toCsv = (rows: readonly (readonly string[])[]) => BOM + rows.map((row) => row.map(escapeCell).join(',')).join('\r\n') + '\r\n'

/**
 * File CSV mẫu để seller điền: đúng 14 cột BE đọc, kèm 2 dòng ví dụ dùng categoryId (1 danh mục lá có thật).
 * Không dùng GET .../bulk/template của BE vì dòng ví dụ ở đó dùng mã danh mục giả (00000000-...).
 */
export function buildImportTemplate(categoryId = ''): string {
  return toCsv([BULK_IMPORT_COLUMNS, ...sampleRows(categoryId)])
}

/** Danh mục lá (không có danh mục con), kèm đường dẫn "Cha › Con" để seller dễ tìm */
export function leafCategories(nodes: Category[], language = 'en', parents: string[] = []): { id: string; path: string }[] {
  return nodes.flatMap((c) => {
    const name = localizedCategoryName(c, language)
    return c.children?.length ? leafCategories(c.children, language, [...parents, name]) : [{ id: c.id, path: [...parents, name].join(' › ') }]
  })
}

/** File tra mã danh mục: BE chỉ nhận category_id là danh mục lá đang bật */
export function buildCategoryList(nodes: Category[], language = 'en'): string {
  return toCsv([['category_id', 'category'], ...leafCategories(nodes, language).map((c) => [c.id, c.path])])
}

/**
 * Đọc CSV (dấu phẩy, ô có thể nằm trong dấu ngoặc kép, "" là 1 dấu ngoặc kép). Bỏ BOM đầu file và dòng trống.
 * maxRows: chỉ lấy bấy nhiêu dòng dữ liệu (xem trước), không tính dòng tiêu đề.
 */
export function parseCsv(text: string, maxRows = Infinity): { header: string[]; rows: string[][] } {
  const input = text.replace(/^﻿/, '')
  const records: string[][] = []
  let field = ''
  let record: string[] = []
  let quoted = false
  for (let i = 0; i < input.length && records.length <= maxRows; i++) {
    const ch = input[i]
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') {
        field += '"'
        i++
      } else if (ch === '"') quoted = false
      else field += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') {
      record.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && input[i + 1] === '\n') i++
      record.push(field)
      if (record.some((cell) => cell.trim() !== '')) records.push(record)
      record = []
      field = ''
    } else field += ch
  }
  if (records.length <= maxRows && (field !== '' || record.length)) {
    record.push(field)
    if (record.some((cell) => cell.trim() !== '')) records.push(record)
  }
  const [header = [], ...rows] = records
  // Giữ nguyên chữ hoa / thường: BE so tên cột chính xác
  return { header: header.map((h) => h.trim()), rows: rows.slice(0, maxRows) }
}

/** Tải 1 chuỗi xuống thành file (không gọi API) */
export function downloadText(content: string, filename: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
