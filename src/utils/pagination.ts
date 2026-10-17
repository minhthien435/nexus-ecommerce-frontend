/** Một ô trong thanh phân trang: số trang hoặc dấu "…" */
export type PageItem = number | 'ellipsis'

/**
 * Danh sách ô cần hiện: luôn có trang đầu, trang cuối và `siblings` trang mỗi bên trang hiện tại.
 * Ví dụ trang 6 / 20: [1, '…', 5, 6, 7, '…', 20]. Khoảng trống chỉ 1 trang thì hiện số thay cho "…".
 */
export function getPageItems(page: number, totalPages: number, siblings = 1): PageItem[] {
  if (totalPages <= 0) return []
  const current = Math.min(Math.max(page, 1), totalPages)
  const start = Math.max(2, current - siblings)
  const end = Math.min(totalPages - 1, current + siblings)
  const items: PageItem[] = [1]
  if (start > 3) items.push('ellipsis')
  else if (start === 3) items.push(2)
  for (let p = start; p <= end; p++) items.push(p)
  if (end < totalPages - 2) items.push('ellipsis')
  else if (end === totalPages - 2) items.push(totalPages - 1)
  if (totalPages > 1) items.push(totalPages)
  return items
}
