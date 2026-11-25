// Giỏ hàng lưu trên máy (khách chưa đăng nhập, mock): câu lỗi theo ngôn ngữ giao diện, message gốc vẫn tiếng Anh cho console
import { afterEach, describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { ApiError } from './client/errors'
import { addFailed, assertQuantity, createLocalCart, MAX_ITEM_QUANTITY } from './localCart'

const line = { skuId: 'sku-1', sku: 'BG-01', productName: 'Bình gốm', imageUrl: '/img.jpg', unitPrice: 100_000 }

const caught = (fn: () => unknown) => {
  try {
    fn()
  } catch (error) {
    return error as ApiError
  }
  throw new Error('expected an error')
}

afterEach(async () => {
  localStorage.clear()
  await i18n.changeLanguage('en')
})

describe('localCart: câu lỗi', () => {
  it('tiếng Anh: giữ nguyên câu cũ', () => {
    expect(caught(() => assertQuantity(0)).message).toBe(`Please choose a quantity between 1 and ${MAX_ITEM_QUANTITY}.`)
    expect(addFailed().message).toBe('We could not add this item. Please try again.')
  })

  it('tiếng Việt: câu dịch hiện nguyên, detail giữ câu gốc', async () => {
    await i18n.changeLanguage('vi')
    const error = caught(() => assertQuantity(100))
    expect(error).toBeInstanceOf(ApiError)
    expect(error.message).toBe('Vui lòng chọn số lượng từ 1 đến 99.')
    expect(error.detail).toBe('Please choose a quantity between 1 and 99.')
    expect(addFailed().message).toBe('Chưa thêm được sản phẩm này. Vui lòng thử lại.')
  })

  it('tiếng Việt: vượt tồn kho, vượt 99, không có trong giỏ', async () => {
    await i18n.changeLanguage('vi')
    const cart = createLocalCart('test-cart', 'c-1')
    cart.add(line, 2, 3)
    expect(caught(() => cart.add(line, 2, 3))).toMatchObject({ errorCode: 'INSUFFICIENT_STOCK', message: 'Chỉ còn 3 sản phẩm trong kho.' })
    expect(caught(() => cart.update('sku-1', 5, 3)).message).toBe('Chỉ còn 3 sản phẩm trong kho.')
    expect(caught(() => cart.add(line, 98))).toMatchObject({ message: 'Mỗi sản phẩm chỉ thêm được tối đa 99 cái.' })
    expect(caught(() => cart.update('nope', 1))).toMatchObject({ statusCode: 404, message: 'Sản phẩm này không có trong giỏ hàng.' })
  })
})
