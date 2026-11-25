// A cart stored in the browser (localStorage). Used by:
//  - the guest cart (visitors who are not logged in): the browser really is the only place it can live,
//  - the mock server cart of a logged-in user (VITE_API_MODE=mock).
// It follows the same rules as the backend: lines are merged by skuId, quantity 0 removes a line,
// totals are always recomputed from the lines.
import i18n from '@/i18n'
import type { Cart, CartItem } from '@/types'
import { ApiError } from './client/errors'

export const MAX_ITEM_QUANTITY = 99

/** A stored line has no subtotal: it is derived, so it can never go out of date */
export type LocalCartLine = Omit<CartItem, 'subtotal'>

// Câu hiện cho người dùng lấy từ cart.json errors.* lúc ném lỗi (đúng ngôn ngữ đang chọn); message là bản gốc cho console
const cartText = (key: 'quantityRange' | 'notInCart' | 'onlyLeft' | 'maxSame' | 'addFailed', params?: Record<string, number>) =>
  i18n.t(`errors.${key}`, { ns: 'cart', ...params })

const invalidQuantity = () =>
  new ApiError({
    statusCode: 400,
    errorCode: 'VALIDATION_ERROR',
    message: `Please choose a quantity between 1 and ${MAX_ITEM_QUANTITY}.`,
    userMessage: cartText('quantityRange', { max: MAX_ITEM_QUANTITY }),
  })

const notInCart = () =>
  new ApiError({ statusCode: 404, errorCode: 'CART_ITEM_NOT_FOUND', message: 'This item is not in your cart.', userMessage: cartText('notInCart') })

/** Vượt tồn kho hoặc vượt giới hạn 99 / sản phẩm */
const overLimit = (limit: number) =>
  new ApiError({
    statusCode: 409,
    errorCode: 'INSUFFICIENT_STOCK',
    message: limit < MAX_ITEM_QUANTITY ? `Only ${limit} left in stock.` : `You can add up to ${MAX_ITEM_QUANTITY} of the same item.`,
    userMessage: limit < MAX_ITEM_QUANTITY ? cartText('onlyLeft', { count: limit }) : cartText('maxSame', { max: MAX_ITEM_QUANTITY }),
  })

/** Khách chưa đăng nhập thêm vào giỏ mà thiếu thông tin hiển thị của sản phẩm */
export const addFailed = () =>
  new ApiError({ statusCode: 400, errorCode: 'VALIDATION_ERROR', message: 'We could not add this item. Please try again.', userMessage: cartText('addFailed') })

/** Quantity must be a whole number. Zero is only allowed when updating (it removes the line). */
export function assertQuantity(quantity: number, { allowZero = false } = {}) {
  const min = allowZero ? 0 : 1
  if (!Number.isInteger(quantity) || quantity < min || quantity > MAX_ITEM_QUANTITY) throw invalidQuantity()
}

function isLine(value: unknown): value is LocalCartLine {
  const line = value as LocalCartLine
  return (
    !!line &&
    typeof line.skuId === 'string' &&
    typeof line.productName === 'string' &&
    typeof line.unitPrice === 'number' &&
    Number.isInteger(line.quantity) &&
    line.quantity > 0
  )
}

export function toCart(cartId: string, lines: LocalCartLine[]): Cart {
  const items: CartItem[] = lines.map((line) => ({ id: line.id ?? line.skuId, ...line, subtotal: line.unitPrice * line.quantity }))
  return {
    cartId,
    items,
    totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
    grandTotal: items.reduce((sum, item) => sum + item.subtotal, 0),
  }
}

export function createLocalCart(storageKey: string, cartId: string) {
  const read = (): LocalCartLine[] => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]') as unknown
      return Array.isArray(saved) ? saved.filter(isLine) : []
    } catch {
      // Corrupted or blocked storage: start with an empty cart
      return []
    }
  }
  const write = (lines: LocalCartLine[]) => {
    try {
      if (lines.length) localStorage.setItem(storageKey, JSON.stringify(lines))
      else localStorage.removeItem(storageKey)
    } catch {
      // Ignore: private mode can block localStorage
    }
  }

  return {
    lines: read,
    get: (): Cart => toCart(cartId, read()),

    /**
     * Adds `quantity` of a variant/SKU, adding up if it is already in the cart.
     * `stockLimit` is the most the buyer can have of this item (never more than MAX_ITEM_QUANTITY).
     */
    add(line: Omit<LocalCartLine, 'quantity'>, quantity: number, stockLimit = MAX_ITEM_QUANTITY): Cart {
      assertQuantity(quantity)
      const lines = read()
      const index = lines.findIndex((l) => l.skuId === line.skuId)
      const nextQuantity = (index === -1 ? 0 : lines[index].quantity) + quantity
      const limit = Math.min(stockLimit, MAX_ITEM_QUANTITY)
      if (nextQuantity > limit) throw overLimit(limit)
      // Keep the latest display info and price when the line already exists
      if (index === -1) lines.push({ ...line, quantity: nextQuantity })
      else lines[index] = { ...lines[index], ...line, quantity: nextQuantity }
      write(lines)
      return toCart(cartId, lines)
    },

    /** Sets the quantity of a line. 0 removes it (NEX-204 AC-1). */
    update(skuId: string, quantity: number, stockLimit = MAX_ITEM_QUANTITY): Cart {
      assertQuantity(quantity, { allowZero: true })
      const lines = read()
      const index = lines.findIndex((l) => l.skuId === skuId)
      if (index === -1) throw notInCart()
      if (quantity === 0) {
        lines.splice(index, 1)
      } else {
        const limit = Math.min(stockLimit, MAX_ITEM_QUANTITY)
        if (quantity > limit) throw overLimit(limit)
        lines[index] = { ...lines[index], quantity }
      }
      write(lines)
      return toCart(cartId, lines)
    },

    remove(skuId: string): Cart {
      const lines = read()
      if (!lines.some((l) => l.skuId === skuId)) throw notInCart()
      const next = lines.filter((l) => l.skuId !== skuId)
      write(next)
      return toCart(cartId, next)
    },

    clear() {
      write([])
    },
  }
}
