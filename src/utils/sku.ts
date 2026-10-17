import type { ProductSku } from '@/types'

/** Lựa chọn của người mua, ví dụ { color: 'Silver', storage: '256GB' } */
export type SkuSelection = Record<string, string>

/** Tên hiển thị của biến thể: "Silver / 256GB". SKU không có thuộc tính thì dùng mã SKU */
export const variantLabel = (sku: Pick<ProductSku, 'attributes' | 'skuCode'>) =>
  Object.values(sku.attributes).join(' / ') || sku.skuCode

/** "storage" → "Storage", "color_name" → "Color name" */
export const attributeLabel = (key: string) => {
  const text = key.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** Các thuộc tính biến thể theo thứ tự xuất hiện: ['color', 'storage'] */
export const attributeKeys = (skus: ProductSku[]) => [...new Set(skus.flatMap((sku) => Object.keys(sku.attributes)))]

/** Các giá trị của một thuộc tính: ['Silver', 'Midnight Black'] */
export const attributeValues = (skus: ProductSku[], key: string) =>
  [...new Set(skus.map((sku) => sku.attributes[key]).filter((value): value is string => Boolean(value)))]

const matches = (sku: ProductSku, selection: SkuSelection) =>
  Object.entries(selection).every(([key, value]) => sku.attributes[key] === value)

/** SKU khớp đủ mọi thuộc tính đã chọn, chưa chọn đủ thì trả về undefined */
export function findSku(skus: ProductSku[], selection: SkuSelection) {
  const keys = attributeKeys(skus)
  if (keys.some((key) => !selection[key])) return keys.length === 0 ? skus[0] : undefined
  return skus.find((sku) => matches(sku, selection))
}

/** Giá trị này còn chọn được không: có SKU còn hàng khớp với nó và các thuộc tính khác đang chọn */
export function isValueAvailable(skus: ProductSku[], selection: SkuSelection, key: string, value: string) {
  const next = { ...selection, [key]: value }
  return skus.some((sku) => sku.availableQuantity > 0 && matches(sku, next))
}

/**
 * Chọn một giá trị. Nếu tổ hợp mới không có SKU (ví dụ màu này không có bản 512GB) thì nhảy sang SKU
 * có giá trị đó, ưu tiên SKU còn hàng và giữ được nhiều lựa chọn cũ nhất.
 */
export function selectValue(skus: ProductSku[], selection: SkuSelection, key: string, value: string): SkuSelection {
  const next = { ...selection, [key]: value }
  if (skus.some((sku) => matches(sku, next))) return next
  const kept = (sku: ProductSku) => Object.entries(selection).filter(([k, v]) => sku.attributes[k] === v).length
  const candidates = skus
    .filter((sku) => sku.attributes[key] === value)
    .sort((a, b) => Number(b.availableQuantity > 0) - Number(a.availableQuantity > 0) || kept(b) - kept(a))
  return candidates[0] ? { ...candidates[0].attributes } : next
}

/** Lựa chọn mặc định: SKU rẻ nhất còn hàng, hết hàng hết thì lấy SKU đầu tiên */
export function defaultSelection(skus: ProductSku[]): SkuSelection {
  const inStock = skus.filter((sku) => sku.availableQuantity > 0).sort((a, b) => a.price - b.price)
  return { ...(inStock[0] ?? skus[0])?.attributes }
}
