// Shop mẫu cho shops.mock.ts và sellerShop.mock.ts, giữ trong bộ nhớ tới khi tải lại trang.
// Mỗi người bán trong sản phẩm mẫu là 1 shop; shop có nhiều sản phẩm nhất thuộc tài khoản mock seller@nexus.vn (usr-002).
import { shopTrustLevelOf } from '@/constants/shop'
import type { MyShop, Product, ShopProfile } from '@/types'
import seedProducts from './seed/products.json'

/**
 * 1 shop mẫu giữ đủ trường cho cả 2 phía: MyShop (đúng SellerShopView của BE) và ShopProfile (đúng
 * PublicShopService.profile của BE). toMine / toPublic chỉ lấy đúng trường của từng phía.
 */
export interface ShopRecord extends MyShop {
  trustLevel: ShopProfile['trustLevel']
  totalProducts: number
  activeAuctionsCount: number
  /** Có lưu nhưng BE không trả ra ngoài */
  identityNumber: string
  /** seller.id của sản phẩm mẫu thuộc shop này */
  productSellerId: string
}

const SCORES = [92, 81, 64, 45, 77, 58]
const products = seedProducts as Product[]
const sellerIds = [...new Set(products.map((p) => p.seller.id))]
// Tài khoản mock seller@nexus.vn (usr-002) giữ shop có nhiều sản phẩm nhất, để thử được các luồng cần nhiều SKU
// (vd đăng ký nhiều SKU vào Flash Deal)
const SAMPLE_SELLER_PRODUCTS = sellerIds.reduce((best, id) =>
  products.filter((p) => p.seller.id === id).length > products.filter((p) => p.seller.id === best).length ? id : best,
)

let shops: ShopRecord[] = sellerIds.map((sellerId, i) => {
  const own = products.filter((p) => p.seller.id === sellerId)
  const name = own[0].seller.shopName || `Nexus Shop ${i + 1}`
  const score = SCORES[i % SCORES.length]
  return {
    id: `shop-${String(i + 1).padStart(2, '0')}`,
    sellerId: sellerId === SAMPLE_SELLER_PRODUCTS ? 'usr-002' : sellerId,
    productSellerId: sellerId,
    name,
    slug: name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
    headline: 'Handpicked Vietnamese goods, shipped with escrow protection',
    description: `${name} sells ${own.length} products on Nexus. Every order is packed by hand and shipped within 24 hours.`,
    // Link đầy đủ như BE thật lưu (ảnh mẫu nằm trong /public của FE)
    logoUrl: new URL(own[0].imageUrl, location.origin).href,
    bannerUrl: new URL(own[own.length - 1].imageUrl, location.origin).href,
    phone: `09${String(10000000 + i * 1234567).slice(0, 8)}`,
    email: null,
    identityNumber: `0792030${String(10000 + i)}`,
    warehouseAddress: 'Lê Lợi, Bến Nghé, Quận 1, TP. Hồ Chí Minh',
    status: 'ACTIVE',
    statusReason: null,
    statusChangedAt: null,
    reputationScore: score,
    trustLevel: shopTrustLevelOf(score),
    ratingAvg: 4.2 + (i % 8) / 10,
    reviewCount: 40 + i * 37,
    followerCount: 120 + i * 210,
    totalProducts: own.length,
    activeAuctionsCount: i % 3,
    createdAt: new Date(Date.UTC(2026, 2 + (i % 6), 10)).toISOString(),
    updatedAt: new Date(Date.UTC(2026, 9, 1)).toISOString(),
  }
})

export const allShops = () => shops

export const findShop = (idOrSlug: string) =>
  shops.find(
    (shop) =>
      shop.id === idOrSlug ||
      shop.slug.toLowerCase() === idOrSlug.toLowerCase(),
  )

export const shopOfSeller = (sellerId: string) => shops.find((shop) => shop.sellerId === sellerId)

export function saveShop(shop: ShopRecord) {
  shops = shops.some((s) => s.id === shop.id) ? shops.map((s) => (s.id === shop.id ? shop : s)) : [...shops, shop]
  return shop
}

export const productsOfShop = (shop: ShopRecord) => products.filter((p) => p.seller.id === shop.productSellerId)

/** Trang shop công khai: đúng ShopProfile */
export function toPublic(shop: ShopRecord): ShopProfile {
  const { id, name, slug, headline, description, logoUrl, bannerUrl, ratingAvg, reviewCount, followerCount, reputationScore, warehouseAddress, trustLevel, totalProducts, activeAuctionsCount, createdAt } = shop
  return {
    id,
    name,
    slug,
    headline,
    description,
    logoUrl,
    bannerUrl,
    ratingAvg,
    reviewCount,
    followerCount,
    reputationScore,
    warehouseAddress,
    trustLevel,
    totalProducts,
    activeAuctionsCount,
    createdAt,
  }
}

/** Shop của tôi: đúng SellerShopView của BE (seller-shop.service.ts toView) */
export function toMine(shop: ShopRecord): MyShop {
  const { id, sellerId, name, slug, headline, description, logoUrl, bannerUrl, phone, email, warehouseAddress, status, statusReason, statusChangedAt, ratingAvg, reviewCount, followerCount, reputationScore, createdAt, updatedAt } = shop
  return { id, sellerId, name, slug, headline, description, logoUrl, bannerUrl, phone, email, warehouseAddress, status, statusReason, statusChangedAt, ratingAvg, reviewCount, followerCount, reputationScore, createdAt, updatedAt }
}
