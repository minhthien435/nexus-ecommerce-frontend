import { describe, expect, it } from 'vitest'
import type { ProductSku } from '@/types'
import {
  attributeKeys,
  attributeLabel,
  attributeValues,
  defaultSelection,
  findSku,
  isValueAvailable,
  selectValue,
  variantLabel,
} from './sku'

const sku = (skuCode: string, attributes: Record<string, string>, availableQuantity: number, price: number) =>
  ({ skuCode, attributes, availableQuantity, price }) as unknown as ProductSku

// Silver có 256GB (còn hàng) và 512GB (hết hàng); Black chỉ có 256GB, rẻ nhất
const SILVER_256 = sku('A', { color: 'Silver', storage: '256GB' }, 2, 300)
const SILVER_512 = sku('B', { color: 'Silver', storage: '512GB' }, 0, 400)
const BLACK_256 = sku('C', { color: 'Black', storage: '256GB' }, 5, 250)
const SKUS = [SILVER_256, SILVER_512, BLACK_256]

describe('nhãn biến thể', () => {
  it('ghép các giá trị thuộc tính', () => {
    expect(variantLabel(SILVER_256)).toBe('Silver / 256GB')
  })

  it('SKU không có thuộc tính thì dùng mã SKU', () => {
    expect(variantLabel(sku('X-01', {}, 1, 1))).toBe('X-01')
  })

  it('tên thuộc tính dễ đọc', () => {
    expect(attributeLabel('storage')).toBe('Storage')
    expect(attributeLabel('color_name')).toBe('Color name')
    expect(attributeLabel('screenSize')).toBe('Screen size')
  })
})

describe('danh sách thuộc tính', () => {
  it('lấy tên thuộc tính theo thứ tự xuất hiện, không trùng', () => {
    expect(attributeKeys(SKUS)).toEqual(['color', 'storage'])
  })

  it('lấy giá trị của 1 thuộc tính, không trùng', () => {
    expect(attributeValues(SKUS, 'color')).toEqual(['Silver', 'Black'])
    expect(attributeValues(SKUS, 'storage')).toEqual(['256GB', '512GB'])
  })
})

describe('findSku', () => {
  it('chọn đủ thì tìm được SKU', () => {
    expect(findSku(SKUS, { color: 'Black', storage: '256GB' })).toBe(BLACK_256)
  })

  it('chưa chọn đủ thì chưa có SKU', () => {
    expect(findSku(SKUS, { color: 'Silver' })).toBeUndefined()
  })

  it('sản phẩm không có biến thể thì lấy SKU duy nhất', () => {
    const only = sku('ONLY', {}, 3, 100)
    expect(findSku([only], {})).toBe(only)
  })
})

describe('isValueAvailable', () => {
  it('giá trị có SKU còn hàng thì chọn được', () => {
    expect(isValueAvailable(SKUS, { color: 'Silver' }, 'storage', '256GB')).toBe(true)
  })

  it('giá trị chỉ có SKU hết hàng thì không chọn được', () => {
    expect(isValueAvailable(SKUS, { color: 'Silver' }, 'storage', '512GB')).toBe(false)
  })
})

describe('selectValue', () => {
  it('tổ hợp có thật thì giữ nguyên lựa chọn', () => {
    expect(selectValue(SKUS, { color: 'Silver', storage: '256GB' }, 'storage', '512GB')).toEqual({
      color: 'Silver',
      storage: '512GB',
    })
  })

  it('tổ hợp không có thì nhảy sang SKU có giá trị vừa chọn', () => {
    // Black không có 512GB → chuyển sang Silver 512GB
    expect(selectValue(SKUS, { color: 'Black', storage: '256GB' }, 'storage', '512GB')).toEqual({
      color: 'Silver',
      storage: '512GB',
    })
  })

  it('nhiều SKU có giá trị vừa chọn: ưu tiên SKU còn hàng', () => {
    // Black không có 512GB; Silver 512GB hết hàng, Gold 512GB còn hàng → chọn Gold
    const gold512 = sku('D', { color: 'Gold', storage: '512GB' }, 4, 450)
    expect(selectValue([...SKUS, gold512], { color: 'Black', storage: '256GB' }, 'storage', '512GB')).toEqual({
      color: 'Gold',
      storage: '512GB',
    })
  })

  it('cùng còn hàng thì giữ được nhiều lựa chọn cũ nhất', () => {
    // Đang chọn Silver + bộ nhớ 1TB (không có). Chọn RAM 8GB: Black 8GB và Silver 8GB đều còn hàng → giữ Silver
    const skus = [
      sku('E', { color: 'Black', storage: '256GB', ram: '8GB' }, 3, 100),
      sku('F', { color: 'Silver', storage: '256GB', ram: '8GB' }, 3, 100),
    ]
    expect(selectValue(skus, { color: 'Silver', storage: '1TB' }, 'ram', '8GB')).toEqual({
      color: 'Silver',
      storage: '256GB',
      ram: '8GB',
    })
  })

  it('giá trị không có SKU nào thì trả lựa chọn mới như vậy', () => {
    expect(selectValue(SKUS, { color: 'Silver' }, 'color', 'Gold')).toEqual({ color: 'Gold' })
  })
})

describe('defaultSelection', () => {
  it('chọn SKU rẻ nhất còn hàng', () => {
    expect(defaultSelection(SKUS)).toEqual({ color: 'Black', storage: '256GB' })
  })

  it('hết hàng hết thì lấy SKU đầu tiên', () => {
    expect(defaultSelection([SILVER_512])).toEqual({ color: 'Silver', storage: '512GB' })
  })

  it('không có SKU nào thì lựa chọn rỗng', () => {
    expect(defaultSelection([])).toEqual({})
  })
})
