// Giá sàn SKU 1.000₫ (anh Minh chốt 23/11): form sản phẩm chặn trước khi gửi, khớp BE CreateSkuDto / UpdateSkuDto
import { describe, expect, it } from 'vitest'
import { MIN_SKU_PRICE, ORDER_REWARD_RULE } from '@/constants/business'
import i18n from '@/i18n'
import { emptySku, productSchema, productSchemaFor, type ProductFormValues } from './productForm'

const form = (price: string, originalPrice = ''): ProductFormValues => ({
  name: 'Bộ ấm chén',
  categoryId: 'cat-1',
  brand: '',
  description: '',
  isAuctionEligible: false,
  images: [{ url: 'https://images.unsplash.com/photo-1.jpg' }],
  primaryImage: 0,
  skus: [{ ...emptySku(), price, originalPrice, weightGrams: '500', lengthCm: '10', widthCm: '10', heightCm: '10' }],
})

const priceErrors = async (values: ProductFormValues) => {
  try {
    await productSchema.validate(values, { abortEarly: false })
    return []
  } catch (error) {
    return (error as { inner: { path: string; message: string }[] }).inner.filter((e) => /price/i.test(e.path)).map((e) => e.message)
  }
}

describe('productSchema: giá sàn SKU', () => {
  it('giá 0₫ hoặc 999₫ bị chặn, 1.000₫ được', async () => {
    expect(MIN_SKU_PRICE).toBe(1000)
    expect(await priceErrors(form('0'))).toEqual(['Price must be at least 1.000₫'])
    expect(await priceErrors(form('999'))).toEqual(['Price must be at least 1.000₫'])
    expect(await priceErrors(form('1000'))).toEqual([])
  })

  it('giá gốc (nếu nhập) cũng không dưới sàn và không thấp hơn giá bán', async () => {
    expect(await priceErrors(form('1000', '1500'))).toEqual([])
    expect(await priceErrors(form('5000', '3000'))).toEqual(['Original price must be at least the selling price'])
    expect(await priceErrors(form('', '999'))).toContain('Original price must be at least 1.000₫')
  })
})

describe('câu giải thích cộng điểm uy tín theo đơn', () => {
  it('đủ 3 điều kiện BE: không khiếu nại, tiền hàng 50.000₫ sau Coin, mỗi người mua 30 ngày 1 lần', () => {
    expect(ORDER_REWARD_RULE).toBe(
      '+5 per order completed without a dispute, when the goods are worth at least 50,000₫ after Coins; each buyer counts once every 30 days; max 100',
    )
  })
})

describe('productSchemaFor (i18n)', () => {
  it('trả câu báo lỗi tiếng Việt khi chuyển sang vi', async () => {
    await i18n.changeLanguage('vi')
    try {
      const schema = productSchemaFor(i18n.getFixedT('vi', 'seller'))
      await expect(schema.validate(form('0'), { abortEarly: false })).rejects.toMatchObject({
        errors: expect.arrayContaining([expect.stringContaining('1.000₫')]),
      })
    } finally {
      await i18n.changeLanguage('en')
    }
  })
})
