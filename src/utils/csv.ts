import { BULK_IMPORT_COLUMNS } from '@/constants/shop'

// BOM ở đầu file để Excel mở đúng tiếng Việt (UTF-8)
const BOM = '﻿'

const SAMPLE_ROWS = [
  ['Bộ Ấm Chén Men Hỏa Biến Bát Tràng', 'gom-su', 'Bát Tràng', 'Bộ ấm chén men hỏa biến nung 1300 độ C', 'BT-HB-01', '650000', '800000', '50', '1500', 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61', 'true'],
  ['Bình Hoa Gốm Chu Đậu', 'gom-su', 'Chu Đậu', 'Bình hoa họa tiết chim hoa lam cổ điển', 'CD-BH-02', '1200000', '1500000', '20', '3000', 'https://images.unsplash.com/photo-1612196808214-b8e1d6145a8c', 'true'],
]

const escapeCell = (value: string) => (/[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)

/** File CSV mẫu để seller điền (đúng cột BE đọc, kèm 2 dòng ví dụ) */
export function buildImportTemplate(): string {
  return BOM + [BULK_IMPORT_COLUMNS as readonly string[], ...SAMPLE_ROWS].map((row) => row.map(escapeCell).join(',')).join('\r\n') + '\r\n'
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
  return { header: header.map((h) => h.trim().toLowerCase()), rows: rows.slice(0, maxRows) }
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
