// A cart stored in the browser (localStorage). Used by:
//  - the guest cart (visitors who are not logged in): the browser really is the only place it can live,
//  - the mock server cart of a logged-in user (VITE_API_MODE=mock).
// It follows the same rules as the backend: lines are merged by variantId, quantity 0 removes a line,
// totals are always recomputed from the lines.
import type { Cart, CartItem } from '@/types'
import { ApiError } from './client/errors'

export const MAX_ITEM_QUANTITY = 99

/** A stored line has no subtotal: it is derived, so it can never go out of date */
export type LocalCartLine = Omit<CartItem, 'subtotal'>

const invalidQuantity = () =>
  new ApiError({
    statusCode: 400,
    errorCode: 'VALIDATION_ERROR',
    message: `Please choose a quantity between 1 and ${MAX_ITEM_QUANTITY}.`,
  })

const notInCart = () => new ApiError({ statusCode: 404, errorCode: 'CART_ITEM_NOT_FOUND', message: 'This item is not in your cart.' })

/** Quantity must be a whole number. Zero is only allowed when updating (it removes the line). */
export function assertQuantity(quantity: number, { allowZero = false } = {}) {
  const min = allowZero ? 0 : 1
  if (!Number.isInteger(quantity) || quantity < min || quantity > MAX_ITEM_QUANTITY) throw invalidQuantity()
}

function isLine(value: unknown): value is LocalCartLine {
  const line = value as LocalCartLine
  return (
    !!line &&
    typeof line.variantId === 'string' &&
    typeof line.productName === 'string' &&
    typeof line.unitPrice === 'number' &&
    Number.isInteger(line.quantity) &&
    line.quantity > 0
  )
}

export function toCart(cartId: string, lines: LocalCartLine[]): Cart {
  const items: CartItem[] = lines.map((line) => ({ ...line, subtotal: line.unitPrice * line.quantity }))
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
     * Adds `quantity` of a variant, adding up if it is already in the cart.
     * `stockLimit` is the most the buyer can have of this item (never more than MAX_ITEM_QUANTITY).
     */
    add(line: Omit<LocalCartLine, 'quantity'>, quantity: number, stockLimit = MAX_ITEM_QUANTITY): Cart {
      assertQuantity(quantity)
      const lines = read()
      const index = lines.findIndex((l) => l.variantId === line.variantId)
      const nextQuantity = (index === -1 ? 0 : lines[index].quantity) + quantity
      const limit = Math.min(stockLimit, MAX_ITEM_QUANTITY)
      if (nextQuantity > limit) {
        throw new ApiError({
          statusCode: 409,
          errorCode: 'INSUFFICIENT_STOCK',
          message: limit < MAX_ITEM_QUANTITY ? `Only ${limit} left in stock.` : `You can add up to ${MAX_ITEM_QUANTITY} of the same item.`,
        })
      }
      // Keep the latest display info and price when the line already exists
      if (index === -1) lines.push({ ...line, quantity: nextQuantity })
      else lines[index] = { ...lines[index], ...line, quantity: nextQuantity }
      write(lines)
      return toCart(cartId, lines)
    },

    /** Sets the quantity of a line. 0 removes it (NEX-204 AC-1). */
    update(variantId: string, quantity: number, stockLimit = MAX_ITEM_QUANTITY): Cart {
      assertQuantity(quantity, { allowZero: true })
      const lines = read()
      const index = lines.findIndex((l) => l.variantId === variantId)
      if (index === -1) throw notInCart()
      if (quantity === 0) {
        lines.splice(index, 1)
      } else {
        const limit = Math.min(stockLimit, MAX_ITEM_QUANTITY)
        if (quantity > limit) {
          throw new ApiError({
            statusCode: 409,
            errorCode: 'INSUFFICIENT_STOCK',
            message: limit < MAX_ITEM_QUANTITY ? `Only ${limit} left in stock.` : `You can add up to ${MAX_ITEM_QUANTITY} of the same item.`,
          })
        }
        lines[index] = { ...lines[index], quantity }
      }
      write(lines)
      return toCart(cartId, lines)
    },

    remove(variantId: string): Cart {
      const lines = read()
      if (!lines.some((l) => l.variantId === variantId)) throw notInCart()
      const next = lines.filter((l) => l.variantId !== variantId)
      write(next)
      return toCart(cartId, next)
    },

    clear() {
      write([])
    },
  }
}
