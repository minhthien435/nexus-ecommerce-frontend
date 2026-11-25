// Mở shop và hồ sơ shop của chính seller, bản mock (cùng dạng sellerShop.api.ts).
// Mở shop thành công thì thêm quyền SELLER cho tài khoản mock, giống BE.
import { MIN_SELLER_REPUTATION } from '@/constants/business'
import { NEW_SHOP_REPUTATION, shopTrustLevelOf } from '@/constants/shop'
import type {
  MyShop,
  RegisteredShop,
  RegisterShopBody,
  SellerReputationHistoryItem,
  SellerReputationHistoryQuery,
  SellerReputationHistoryResult,
  UpdateShopBody,
} from '@/types'
import { paginate } from './query'
import { ApiError } from '../client/errors'
import { currentUser } from './session'
import { allShops, saveShop, shopOfSeller, toMine, type ShopRecord } from './shopData'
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
  if (shopOfSeller(userId)) throw new ApiError({ statusCode: 409, errorCode: 'CONFLICT', message: 'Tài khoản đã đăng ký cửa hàng' })
  const name = body.name.trim()
  if (allShops().some((s) => s.name.toLowerCase() === name.toLowerCase())) {
    throw new ApiError({ statusCode: 409, errorCode: 'CONFLICT', message: 'Tên cửa hàng đã được sử dụng' })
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
    statusReason: null,
    statusChangedAt: null,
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
    updatedAt: new Date().toISOString(),
  })
  // Giống BE: cấp quyền SELLER và trả lại toàn bộ roles của tài khoản
  const roles = user ? (user.roles.includes('SELLER') ? user.roles : [...user.roles, 'SELLER' as const]) : ['BUYER' as const, 'SELLER' as const]
  if (user && !user.roles.includes('SELLER')) await resource('users').update(user.id, { roles })
  return { ...toMine(shop), roles }
}

export async function getMyShop(): Promise<MyShop | null> {
  await mockDelay()
  const userId = (await actor())?.id ?? SAMPLE_SELLER_ID
  const shop = shopOfSeller(userId)
  return shop ? structuredClone(toMine(shop)) : null
}

// Giống BE: đã đóng thì trả lại như cũ
export async function closeMyShop(): Promise<MyShop> {
  await mockDelay()
  const userId = (await actor())?.id ?? SAMPLE_SELLER_ID
  const shop = shopOfSeller(userId)
  if (!shop) throw new ApiError({ statusCode: 404, errorCode: 'NOT_FOUND', message: 'Không tìm thấy cửa hàng' })
  if (shop.status === 'CLOSED') return toMine(shop)
  const at = new Date().toISOString()
  return toMine(saveShop({ ...shop, status: 'CLOSED', statusReason: 'Closed by the seller', statusChangedAt: at, updatedAt: at }))
}

export async function updateMyShop(body: UpdateShopBody): Promise<MyShop> {
  await mockDelay()
  const userId = (await actor())?.id ?? SAMPLE_SELLER_ID
  const shop = shopOfSeller(userId)
  if (!shop) throw new ApiError({ statusCode: 404, errorCode: 'NOT_FOUND', message: 'Không tìm thấy cửa hàng' })
  if (Object.values(body).every((value) => value === undefined)) {
    throw new ApiError({ statusCode: 400, errorCode: 'BAD_REQUEST', message: 'Payload cập nhật cửa hàng không được để trống' })
  }
  // Giống BE: không gửi = giữ nguyên, null = xoá
  const pick = <K extends keyof UpdateShopBody>(key: K, current: ShopRecord[K]) => (body[key] === undefined ? current : body[key])
  const saved = saveShop({
    ...shop,
    headline: pick('headline', shop.headline) as string | null,
    description: pick('description', shop.description) as string | null,
    logoUrl: pick('logoUrl', shop.logoUrl) as string | null,
    bannerUrl: pick('bannerUrl', shop.bannerUrl) as string | null,
    email: pick('email', shop.email) as string | null,
    phone: body.phone ?? shop.phone,
    warehouseAddress: body.warehouseAddress ?? shop.warehouseAddress,
    updatedAt: new Date().toISOString(),
  })
  return structuredClone(toMine(saved))
}

const daysAgoIso = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()

function buildSampleReputationHistory(shop: ShopRecord): SellerReputationHistoryItem[] {
  const current = shop.reputationScore
  return [
    {
      id: `rep-${shop.id}-3`,
      sourceType: 'ORDER_COMPLETION',
      referenceId: 'ord-sample-002',
      orderId: 'ord-sample-002',
      oldScore: Math.max(0, current - 5),
      newScore: current,
      delta: 5,
      reason: 'Hoàn tất đơn hàng đạt ngưỡng uy tín',
      createdAt: daysAgoIso(1),
    },
    {
      id: `rep-${shop.id}-2`,
      sourceType: 'DISPUTE_PENALTY',
      referenceId: 'dsp-sample-001',
      orderId: 'ord-sample-001',
      oldScore: Math.max(0, current - 5 + 5),
      newScore: Math.max(0, current - 5),
      delta: -5,
      reason: 'Trừ điểm khiếu nại hoàn tiền (Accepted Refund)',
      createdAt: daysAgoIso(4),
    },
    {
      id: `rep-${shop.id}-1`,
      sourceType: 'SHOP_PROFILE_COMPLETION',
      referenceId: shop.id,
      orderId: null,
      oldScore: Math.max(0, current - 10),
      newScore: Math.max(0, current - 5 + 5),
      delta: 10,
      reason: 'Hoàn thiện đầy đủ hồ sơ cửa hàng',
      createdAt: daysAgoIso(9),
    },
  ]
}

export async function getReputationHistory(
  query: SellerReputationHistoryQuery = {},
): Promise<SellerReputationHistoryResult | null> {
  await mockDelay()
  const userId = (await actor())?.id ?? SAMPLE_SELLER_ID
  const shop = shopOfSeller(userId)
  if (!shop) return null

  const records = buildSampleReputationHistory(shop)
  const page = Math.max(1, query.page ?? 1)
  const limit = Math.min(100, Math.max(1, query.limit ?? 10))
  const paged = paginate(records, { page, limit })

  return {
    currentReputationScore: shop.reputationScore,
    auctionEligibilityThreshold: MIN_SELLER_REPUTATION,
    isAuctionEligible: shop.reputationScore >= MIN_SELLER_REPUTATION,
    history: paged.items,
    meta: paged.meta,
  }
}
