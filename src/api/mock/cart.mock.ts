// Mock of the cart service. Same function names, arguments and return type as cart.api.ts.
// A logged-in user has a "server" cart (kept in localStorage per user); a visitor uses the guest cart.
// Rules checked here mirror the backend: the product must exist, be on sale and in stock (BR-03.1).
// BR-03.2: adding to the cart does NOT reserve stock, it only checks it.
//
// skuId is the SKU id (catalogData.ts). A product without SKUs in the seed has one default SKU whose id is the
// product id, so carts saved before FE-206 still work.
import type { AddToCartBody, Cart, CartItem, CartItemFlashDeal, Product, ProductSku, UpdateCartItemBody } from '@/types'
import { cartFlashDealMockWarning } from '@/utils/flashDeal'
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
  skuId: sku.id,
  productName: product.name,
  productSlug: product.slug,
  sku: variantLabel(sku),
  unitPrice: sku.price,
  imageUrl: sku.imageUrl ?? product.imageUrl,
  weightGrams: sku.weightGrams ?? 500,
})

function toCartFlashDeal(sku: ProductSku): CartItemFlashDeal | null {
  const deal = sku.activeFlashDeal
  if (!deal) return null
  return {
    itemId: deal.flashDealItemId,
    flashPrice: deal.flashPrice,
    regularPrice: deal.originalPrice,
    remainingQuota: deal.remainingQuota,
    maxPerBuyer: deal.maxPerBuyer,
    endsAt: deal.endsAt,
  }
}

async function enrichCart(cart: Cart): Promise<Cart> {
  const items: CartItem[] = await Promise.all(
    cart.items.map(async (item) => {
      const found = await findSkuById(item.skuId)
      if (!found) return item
      const flashDeal = toCartFlashDeal(found.sku)
      const flashDealWarning = cartFlashDealMockWarning(item.quantity, flashDeal)
      const dealEnded = Boolean(flashDeal && Date.parse(flashDeal.endsAt) <= Date.now())
      const unitPrice = flashDeal ? (dealEnded ? flashDeal.regularPrice : flashDeal.flashPrice) : item.unitPrice
      return {
        ...item,
        productSlug: item.productSlug ?? found.product.slug,
        unitPrice,
        subtotal: unitPrice * item.quantity,
        flashDeal,
        flashDealWarning,
      }
    }),
  )
  return {
    ...cart,
    items,
    grandTotal: items.reduce((sum, item) => sum + item.subtotal, 0),
  }
}

async function findProduct(skuId: string): Promise<SkuOnSale> {
  const found = await findSkuById(skuId)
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
  return enrichCart(activeCart().get())
}

export async function addItem(body: AddToCartBody): Promise<Cart> {
  await mockDelay(CART_DELAY_MS)
  assertQuantity(body.quantity)
  const found = await findProduct(body.skuId)
  return enrichCart(activeCart().add(toLine(found), body.quantity, found.sku.availableQuantity))
}

export async function updateQuantity(skuId: string, quantity: UpdateCartItemBody['quantity']): Promise<Cart> {
  await mockDelay(CART_DELAY_MS)
  assertQuantity(quantity, { allowZero: true })
  // Removing needs no stock check; raising the quantity must respect the current stock
  if (quantity === 0) return enrichCart(activeCart().update(skuId, 0))
  const { sku } = await findProduct(skuId)
  return enrichCart(activeCart().update(skuId, quantity, sku.availableQuantity))
}

export async function removeItem(skuId: string): Promise<Cart> {
  await mockDelay(CART_DELAY_MS)
  return enrichCart(activeCart().remove(skuId))
}
