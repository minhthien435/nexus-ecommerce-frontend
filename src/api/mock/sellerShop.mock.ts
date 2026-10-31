// Mở shop và hồ sơ shop của chính seller, bản mock (cùng dạng sellerShop.api.ts).
// Mở shop thành công thì thêm quyền SELLER cho tài khoản mock, giống BE.
import { NEW_SHOP_REPUTATION, shopTrustLevelOf } from '@/constants/shop'
import type { MyShop, RegisteredShop, RegisterShopBody, UpdateShopBody } from '@/types'
import { ApiError } from '../client/errors'
import { currentUser } from './session'
import { allShops, saveShop, shopOfSeller, toMine } from './shopData'
import { mockDelay, resource } from './store'

// Người đang đăng nhập. Chạy real mà BE chưa có route (dev dùng dữ liệu mẫu) thì không có phiên mock:
// coi như seller mẫu usr-002 để vẫn xem / sửa được hồ sơ shop mẫu
const SAMPLE_SELLER_ID = 'usr-002'
async function actor() {
  try {
    return await currentUser()
  } catch {
    return null
  }
}

const slugOf = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')

export async function registerShop(body: RegisterShopBody): Promise<RegisteredShop> {
  await mockDelay()
  const user = await actor()
  const userId = user?.id ?? 'sample-buyer'
  if (shopOfSeller(userId)) throw new ApiError({ statusCode: 409, errorCode: 'SHOP_ALREADY_EXISTS', message: 'This account already has a shop' })
  const name = body.name.trim()
  if (allShops().some((s) => s.name.toLowerCase() === name.toLowerCase())) {
    throw new ApiError({ statusCode: 409, errorCode: 'SHOP_NAME_TAKEN', message: 'This shop name is already taken', errors: [{ field: 'name', rule: 'unique', message: 'This shop name is already taken' }] })
  }
  let slug = slugOf(body.slug?.trim() || name)
  if (allShops().some((s) => s.slug === slug)) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`
  const shop = saveShop({
    id: `shop-${crypto.randomUUID().slice(0, 8)}`,
    sellerId: userId,
    productSellerId: userId,
    name,
    slug,
    headline: body.headline?.trim() || null,
    description: body.description?.trim() || null,
    logoUrl: body.logoUrl || null,
    bannerUrl: body.bannerUrl || null,
    phone: body.phone,
    email: body.email || null,
    identityNumber: body.identityNumber,
    warehouseAddress: body.warehouseAddress,
    status: 'ACTIVE',
    reputationScore: NEW_SHOP_REPUTATION,
    trustLevel: shopTrustLevelOf(NEW_SHOP_REPUTATION),
    ratingAvg: 5,
    reviewCount: 0,
    followerCount: 0,
    totalProducts: 0,
    activeAuctionsCount: 0,
    createdAt: new Date().toISOString(),
  })
  if (user && !user.roles.includes('SELLER')) await resource('users').update(user.id, { roles: [...user.roles, 'SELLER'] })
  const { id, sellerId, headline, status, reputationScore, trustLevel, createdAt } = shop
  return { id, sellerId, name, slug, headline, status, reputationScore, trustLevel, createdAt }
}

export async function getMyShop(): Promise<MyShop | null> {
  await mockDelay()
  const userId = (await actor())?.id ?? SAMPLE_SELLER_ID
  const shop = shopOfSeller(userId)
  return shop ? structuredClone(toMine(shop)) : null
}

export async function updateMyShop(body: UpdateShopBody): Promise<MyShop> {
  await mockDelay()
  const userId = (await actor())?.id ?? SAMPLE_SELLER_ID
  const shop = shopOfSeller(userId)
  if (!shop) throw new ApiError({ statusCode: 404, errorCode: 'SHOP_NOT_FOUND', message: 'You have not opened a shop yet' })
  const clean = (value: string | undefined, current: string | null) => (value === undefined ? current : value.trim() || null)
  const saved = saveShop({
    ...shop,
    headline: clean(body.headline, shop.headline),
    description: clean(body.description, shop.description),
    logoUrl: clean(body.logoUrl, shop.logoUrl),
    bannerUrl: clean(body.bannerUrl, shop.bannerUrl),
    phone: body.phone?.trim() || shop.phone,
    warehouseAddress: body.warehouseAddress?.trim() || shop.warehouseAddress,
  })
  return structuredClone(toMine(saved))
}
