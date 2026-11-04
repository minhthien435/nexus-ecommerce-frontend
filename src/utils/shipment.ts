// Thông tin vận chuyển của 1 đơn. BE (shipSellerOrder, main ef5ae53) KHÔNG có cột riêng cho đơn vị / mã vận đơn:
// nó ghép vào lý do của dòng lịch sử SHIPPED theo dạng
//   "Đơn vị vận chuyển: <carrier> | Mã vận đơn: <tracking> | Ghi chú: <note>"
// (trường nào không gửi thì bỏ, không gửi gì thì là câu mặc định). FE đọc lại từ chuỗi đó, dùng chung cho
// trang chi tiết đơn của Seller và của người mua. Khi BE trả thẳng trackingCode / carrierName thì chỉ cần sửa ở đây.

export interface ShipmentInfo {
  carrierName: string | null
  trackingCode: string | null
  note: string | null
}

const LABELS: Record<keyof ShipmentInfo, string> = {
  carrierName: 'Đơn vị vận chuyển',
  trackingCode: 'Mã vận đơn',
  note: 'Ghi chú',
}

/** Tách lý do của dòng lịch sử SHIPPED; không có đơn vị lẫn mã vận đơn thì trả null */
export function parseShipmentReason(reason: string | null | undefined): ShipmentInfo | null {
  if (!reason) return null
  const info: ShipmentInfo = { carrierName: null, trackingCode: null, note: null }
  for (const part of reason.normalize('NFC').split(' | ')) {
    for (const key of Object.keys(LABELS) as (keyof ShipmentInfo)[]) {
      const prefix = `${LABELS[key]}: `
      if (part.startsWith(prefix)) info[key] = part.slice(prefix.length).trim() || null
    }
  }
  return info.carrierName || info.trackingCode ? info : null
}

/**
 * Dựng lại đúng chuỗi BE ghi, để sau khi Ship xong FE tự thêm dòng lịch sử vào màn hình
 * (BE chỉ trả { orderId, status, trackingCode, carrierName, updatedAt }, không gọi lại GET chi tiết).
 */
export function buildShipmentReason({ carrierName, trackingCode, note }: Partial<ShipmentInfo>): string | null {
  const parts = [
    carrierName && `${LABELS.carrierName}: ${carrierName}`,
    trackingCode && `${LABELS.trackingCode}: ${trackingCode}`,
    note && `${LABELS.note}: ${note}`,
  ].filter(Boolean)
  return parts.length ? parts.join(' | ') : null
}

/** Viết tắt đơn vị cho ô logo: "Giao Hàng Nhanh (GHN)" → "GHN", "Viettel Post" → "VTP" */
export function carrierShortName(carrierName: string): string {
  const inBrackets = carrierName.match(/\(([^)]+)\)/)?.[1]
  if (inBrackets) return inBrackets.slice(0, 4).toUpperCase()
  if (/viettel/i.test(carrierName)) return 'VTP'
  return carrierName
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 4)
    .toUpperCase()
}

