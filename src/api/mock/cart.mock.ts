// Mock of the cart service. Same function names, arguments and return type as cart.api.ts.
// A logged-in user has a "server" cart (kept in localStorage per user); a visitor uses the guest cart.
// Rules checked here mirror the backend: the product must exist, be on sale and in stock (BR-03.1).
// BR-03.2: adding to the cart does NOT reserve stock, it only checks it.
//
// Mock products have no SKUs yet, so here a variantId is the product id. Once FE-206 passes real SKU ids,
// nothing in this file's contract changes.
import type { AddToCartBody, Cart, Product, UpdateCartItemBody } from '@/types'
import { ApiError } from '../client/errors'
import { tokenStore } from '../client/tokenStore'
import { guestCart } from '../guestCart'
import { assertQuantity, createLocalCart, type LocalCartLine } from '../localCart'
import { mockDelay, resource } from './store'

// Cart calls should feel instant: the header badge must update right after "Add to cart"
const CART_DELAY_MS = 150

// The mock access token is `mock.<base64 payload>.signature` (see auth.mock.ts); `sub` is the user id
function currentUserId(): string | null {
  const token = tokenStore.get()
  if (!token) return null
  try {
    return (JSON.parse(atob(token.split('.')[1])) as { sub?: string }).sub ?? 'user'
  } catch {
    return 'user'
  }
}

function activeCart() {
  const userId = currentUserId()
  return userId ? createLocalCart(`nexus-mock:cart:${userId}`, `cart-${userId}`) : guestCart
}

const toLine = (product: Product): Omit<LocalCartLine, 'quantity'> => ({
  variantId: product.id,
  productName: product.name,
  sku: product.slug,
  unitPrice: product.price,
  imageUrl: product.imageUrl,
})

async function findProduct(variantId: string): Promise<Product> {
  const product = await resource('products').get(variantId)
  if (!product || product.status === 'DRAFT' || product.status === 'ARCHIVED') {
    throw new ApiError({ statusCode: 404, errorCode: 'PRODUCT_NOT_FOUND', message: 'This product is no longer available.' })
  }
  if (product.status === 'OUT_OF_STOCK' || product.availableQuantity <= 0) {
    throw new ApiError({ statusCode: 409, errorCode: 'OUT_OF_STOCK', message: 'This product is out of stock.' })
  }
  return product
}

export async function getMyCart(): Promise<Cart> {
  await mockDelay(CART_DELAY_MS)
  return activeCart().get()
}

export async function addItem(body: AddToCartBody): Promise<Cart> {
  await mockDelay(CART_DELAY_MS)
  assertQuantity(body.quantity)
  const product = await findProduct(body.variantId)
  return activeCart().add(toLine(product), body.quantity, product.availableQuantity)
}

export async function updateQuantity(variantId: string, quantity: UpdateCartItemBody['quantity']): Promise<Cart> {
  await mockDelay(CART_DELAY_MS)
  assertQuantity(quantity, { allowZero: true })
  // Removing needs no stock check; raising the quantity must respect the current stock
  if (quantity === 0) return activeCart().update(variantId, 0)
  const product = await findProduct(variantId)
  return activeCart().update(variantId, quantity, product.availableQuantity)
}

export async function removeItem(variantId: string): Promise<Cart> {
  await mockDelay(CART_DELAY_MS)
  return activeCart().remove(variantId)
}
