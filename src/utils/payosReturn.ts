// PayOS đưa người dùng quay về /checkout/payment-result?orderCode=… (mã số của PayOS), không kèm id đơn của Nexus.
// Trước khi chuyển sang PayOS, FE ghi nhớ orderCode → orderId để trang kết quả biết hỏi BE đơn nào.
// Lưu ở localStorage (người dùng có thể quay về ở tab khác); không đọc được thì trang kết quả tự báo chung chung.

const KEY = 'nexus:payos-orders'
const MAX_ENTRIES = 10

type PendingPayments = Record<string, string>

function read(): PendingPayments {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as PendingPayments
  } catch {
    return {}
  }
}

export function rememberPayosOrder(orderCode: number, orderId: string) {
  try {
    const kept = Object.entries(read()).slice(-(MAX_ENTRIES - 1))
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...kept, [String(orderCode), orderId]])))
  } catch {
    // Không lưu được (chế độ ẩn danh, bị chặn): trang kết quả vẫn mở được đơn qua My orders
  }
}

export function orderIdOfPayosCode(orderCode: string | null): string | null {
  return orderCode ? (read()[orderCode] ?? null) : null
}

/** Đã từng tạo link PayOS cho đơn này trên thiết bị hiện tại hay chưa (BE khoá đổi Coin khi đã có link) */
export function hasPayosOrderLink(orderId: string | null | undefined): boolean {
  return Boolean(orderId && Object.values(read()).includes(orderId))
}
