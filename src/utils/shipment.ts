import type { Address } from '@/types'
import { isShippableAddress } from '@/utils/address'
// Thông tin vận chuyển của 1 đơn, dùng chung cho trang chi tiết đơn của Seller và của người mua.
// Từ BE 8a53c4a, đơn có cột riêng carrierName / trackingCode (shipmentOf đọc trước). BE vẫn ghi vào lý do của dòng lịch sử
// SHIPPED theo dạng "Đơn vị vận chuyển: <carrier> | Mã vận đơn: <tracking> | Ghi chú: <note>": ghi chú chỉ có ở đó,
// và đơn giao trước khi có cột riêng thì đọc lại từ chuỗi này.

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

/**
 * Đơn vị + mã vận đơn của 1 đơn: lấy field của BE, thiếu thì đọc từ lý do của dòng lịch sử SHIPPED; ghi chú lấy từ lý do.
 * Chưa có gì thì null.
 */
export function shipmentOf(
  order: { carrierName: string | null; trackingCode: string | null },
  shippedReason?: string | null,
): ShipmentInfo | null {
  const fromReason = parseShipmentReason(shippedReason)
  const carrierName = order.carrierName ?? fromReason?.carrierName ?? null
  const trackingCode = order.trackingCode ?? fromReason?.trackingCode ?? null
  return carrierName || trackingCode ? { carrierName, trackingCode, note: fromReason?.note ?? null } : null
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
 * Chuỗi này chỉ để hiện lịch sử; đơn vị / mã vận đơn của đơn thì gán từ chính response (xem SellerOrderDetailPage).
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

/** Mã quận GHN luôn là số nguyên >= 1000 (ví dụ Quận 1 = 1442); mã GSO cũ là 3 chữ số ("769") */
export function isGhnAddress(addr: Pick<Address, 'addressScheme' | 'provinceName' | 'wardName'> | null | undefined): boolean {
  // Từ BE ee83576 chỉ địa chỉ GHN 2 cấp (ghn_v3) mới báo giá / đặt hàng / tạo vận đơn được
  return isShippableAddress(addr)
}

