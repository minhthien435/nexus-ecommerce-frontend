// Mock of the cart service. Same function names, arguments and return type as cart.api.ts.
// A logged-in user has a "server" cart (kept in localStorage per user); a visitor uses the guest cart.
// Rules checked here mirror the backend: the product must exist, be on sale and in stock (BR-03.1).
// BR-03.2: adding to the cart does NOT reserve stock, it only checks it.
//
// variantId is the SKU id (catalogData.ts). A product without SKUs in the seed has one default SKU whose id is the
// product id, so carts saved before FE-206 still work.
import type { AddToCartBody, Cart, Product, ProductSku, UpdateCartItemBody } from '@/types'
import { variantLabel } from '@/utils/sku'
import { ApiError } from '../client/errors'
import { tokenStore } from '../client/tokenStore'
import { guestCart } from '../guestCart'
import { assertQuantity, createLocalCart, type LocalCartLine } from '../localCart'
import { findSkuById } from './catalogData'
import { mockDelay } from './store'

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

interface SkuOnSale {
  product: Product
  sku: ProductSku
}

const toLine = ({ product, sku }: SkuOnSale): Omit<LocalCartLine, 'quantity'> => ({
  variantId: sku.id,
  productName: product.name,
  sku: variantLabel(sku),
  unitPrice: sku.price,
  imageUrl: sku.imageUrl ?? product.imageUrl,
})

async function findProduct(variantId: string): Promise<SkuOnSale> {
  const found = await findSkuById(variantId)
  if (!found || found.product.status === 'DRAFT' || found.product.status === 'ARCHIVED') {
    throw new ApiError({ statusCode: 404, errorCode: 'PRODUCT_NOT_FOUND', message: 'This product is no longer available.' })
  }
  if (found.product.status === 'OUT_OF_STOCK' || found.sku.availableQuantity <= 0) {
    throw new ApiError({ statusCode: 409, errorCode: 'OUT_OF_STOCK', message: 'This product is out of stock.' })
  }
  return found
}

export async function getMyCart(): Promise<Cart> {
  await mockDelay(CART_DELAY_MS)
  return activeCart().get()
}

export async function addItem(body: AddToCartBody): Promise<Cart> {
  await mockDelay(CART_DELAY_MS)
  assertQuantity(body.quantity)
  const found = await findProduct(body.variantId)
  return activeCart().add(toLine(found), body.quantity, found.sku.availableQuantity)
}

export async function updateQuantity(variantId: string, quantity: UpdateCartItemBody['quantity']): Promise<Cart> {
  await mockDelay(CART_DELAY_MS)
  assertQuantity(quantity, { allowZero: true })
  // Removing needs no stock check; raising the quantity must respect the current stock
  if (quantity === 0) return activeCart().update(variantId, 0)
  const { sku } = await findProduct(variantId)
  return activeCart().update(variantId, quantity, sku.availableQuantity)
}

export async function removeItem(variantId: string): Promise<Cart> {
  await mockDelay(CART_DELAY_MS)
  return activeCart().remove(variantId)
}
