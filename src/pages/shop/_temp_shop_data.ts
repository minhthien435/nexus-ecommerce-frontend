import type { Auction, Product, SellerSummary } from '@/types'

export type TrustLevel = 'VIP' | 'GOLD' | 'SILVER' | 'STANDARD'

export interface ShopProfile {
  id: string
  sellerId: string
  name: string
  slug: string
  headline: string
  description: string
  logoUrl: string
  bannerUrl: string
  reputationScore: number
  trustLevel: TrustLevel
  ratingAvg: number
  reviewCount: number
  followerCount: number
  totalProducts: number
  activeAuctionsCount: number
  warehouseAddress: string
  createdAt: string
  chatResponseRate: string
  isVerified: boolean
}

export interface ShopProductQuery {
  page?: number
  limit?: number
  categoryId?: string
  minPrice?: number
  maxPrice?: number
  keyword?: string
  sort?: 'newest' | 'popular' | 'price_asc' | 'price_desc'
}

export interface ShopCategoryItem {
  id: string
  name: string
  slug: string
  count: number
}

// -------------------------------------------------------------
// 3 MOCK SHOPS WITH COMPREHENSIVE DATA (GOLD, VIP, STANDARD)
// -------------------------------------------------------------

export const MOCK_SHOPS: ShopProfile[] = [
  {
    id: 'e4b2d180-87ef-4d32-9cb1-80a5e8a93112',
    sellerId: 'd0e82c5a-38d1-4061-9c17-104c8680e64f',
    name: 'Gốm Sứ Bát Tràng Store',
    slug: 'gom-su-bat-trang',
    headline: 'Tinh hoa gốm sứ thủ công truyền thống Việt Nam',
    description:
      'Chuyên sản xuất và phân phối bình hoa, ấm chén men rạn, men hỏa biến cao cấp nung ở 1300°C. 100% sản phẩm thủ công nghệ nhân Bát Tràng, bảo hành nứt vỡ trong quá trình vận chuyển và hoàn tiền 100% nếu phát hiện lỗi chế tác.',
    logoUrl: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=400&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1612196808214-b8e1d6145a8c?auto=format&fit=crop&w=1600&q=80',
    reputationScore: 82,
    trustLevel: 'GOLD',
    ratingAvg: 4.9,
    reviewCount: 320,
    followerCount: 1250,
    totalProducts: 10,
    activeAuctionsCount: 2,
    warehouseAddress: 'Xóm 2 Làng cổ Bát Tràng, Huyện Gia Lâm, Hà Nội',
    createdAt: '2026-03-15T08:00:00.000Z',
    chatResponseRate: '99% (within minutes)',
    isVerified: true,
  },
  {
    id: 'f9c3a220-41da-45e1-8722-12f8490a1901',
    sellerId: 'b2e109d3-550a-428a-810a-39c298019b88',
    name: 'Leica Corner Hanoi',
    slug: 'leica-corner-hanoi',
    headline: 'Authentic Luxury Cameras & Vintage Lenses',
    description:
      'Điểm đến uy tín cho các nhà sưu tập máy ảnh Leica M, Rangefinder cơ học và ống kính quang học cổ điển chính hãng tại Việt Nam. Toàn bộ sản phẩm được thẩm định nguồn gốc nghiêm ngặt, cam kết nguyên bản và bảo hành 12 tháng.',
    logoUrl: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=400&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1452421822248-d4c2b47f0c81?auto=format&fit=crop&w=1600&q=80',
    reputationScore: 94,
    trustLevel: 'VIP',
    ratingAvg: 5.0,
    reviewCount: 540,
    followerCount: 3800,
    totalProducts: 8,
    activeAuctionsCount: 2,
    warehouseAddress: '45 Tràng Tiền, Quận Hoàn Kiếm, Hà Nội',
    createdAt: '2025-11-20T08:00:00.000Z',
    chatResponseRate: '99% (within minutes)',
    isVerified: true,
  },
  {
    id: 'a872110c-99d1-4190-8ba2-9988220011bb',
    sellerId: '98d1a039-7729-4112-a100-332918290333',
    name: 'Vintage Camera Shop',
    slug: 'vintage-camera-shop',
    headline: 'Máy ảnh film & phụ kiện vintage giá tốt',
    description:
      'Cửa hàng chuyên các dòng máy ảnh film PnS, máy cơ khí cổ điển thập niên 80-90 dành cho học sinh, sinh viên và người mới bắt đầu trải nghiệm bộ môn nhiếp ảnh analog.',
    logoUrl: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=400&q=80',
    bannerUrl: 'https://images.unsplash.com/photo-1495707902641-75cac588d2e9?auto=format&fit=crop&w=1600&q=80',
    reputationScore: 45,
    trustLevel: 'STANDARD',
    ratingAvg: 4.2,
    reviewCount: 45,
    followerCount: 210,
    totalProducts: 6,
    activeAuctionsCount: 0,
    warehouseAddress: '128 Nguyễn Đình Chiểu, Quận 3, TP. Hồ Chí Minh',
    createdAt: '2026-09-01T08:00:00.000Z',
    chatResponseRate: '88% (within a few hours)',
    isVerified: false,
  },
]

// -------------------------------------------------------------
// MOCK PRODUCTS FOR SHOPS
// -------------------------------------------------------------

function makeSellerSummary(shop: ShopProfile): SellerSummary {
  return {
    id: shop.sellerId,
    shopName: shop.name,
    reputationScore: shop.reputationScore,
    trustLevel: shop.trustLevel === 'GOLD' ? 'VIP' : shop.trustLevel === 'VIP' ? 'VIP' : 'STANDARD',
  }
}

export const MOCK_SHOP_PRODUCTS: Record<string, Product[]> = {
  // Shop 1: Gốm Sứ Bát Tràng
  'e4b2d180-87ef-4d32-9cb1-80a5e8a93112': [
    {
      id: 'prod-bt-01',
      slug: 'bo-am-chen-men-hoa-bien-hoang-tho',
      name: 'Bộ Ấm Chén Men Hỏa Biến Hoàng Thổ Bát Tràng Cao Cấp',
      brand: 'Bát Tràng Art',
      imageUrl: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=600&q=80',
      price: 650000,
      originalPrice: 850000,
      discountPercent: 24,
      rating: 4.9,
      reviewCount: 88,
      soldCount: 142,
      availableQuantity: 35,
      freeShipping: true,
      categoryId: 'cat-gom-su',
      category: { id: 'cat-gom-su', name: 'Gốm Sứ Mỹ Nghệ', slug: 'gom-su-my-nghe' },
      seller: makeSellerSummary(MOCK_SHOPS[0]),
      isFeatured: true,
      isDeal: false,
      isNew: true,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-10-01T00:00:00.000Z',
    },
    {
      id: 'prod-bt-02',
      slug: 'binh-hoa-men-ran-co-hoa-tiet-sen-xanh',
      name: 'Bình Hoa Men Rạn Cổ Họa Tiết Hoa Sen Vẽ Tay Khử Độc',
      brand: 'Bát Tràng Heritage',
      imageUrl: 'https://images.unsplash.com/photo-1612196808214-b8e1d6145a8c?auto=format&fit=crop&w=600&q=80',
      price: 1200000,
      originalPrice: 1500000,
      discountPercent: 20,
      rating: 5.0,
      reviewCount: 52,
      soldCount: 89,
      availableQuantity: 18,
      freeShipping: true,
      categoryId: 'cat-binh-hoa',
      category: { id: 'cat-binh-hoa', name: 'Bình Hoa Phong Thủy', slug: 'binh-hoa-phong-thuy' },
      seller: makeSellerSummary(MOCK_SHOPS[0]),
      isFeatured: true,
      isDeal: true,
      isNew: false,
      dealSoldPercent: 65,
      status: 'ACTIVE',
      createdAt: '2026-09-20T00:00:00.000Z',
    },
    {
      id: 'prod-bt-03',
      slug: 'bo-ly-uong-tra-men-ngoc-sen-hong',
      name: 'Bộ 6 Ly Trà Men Ngọc Tinh Xảo Họa Tiết Cánh Sen',
      brand: 'Bát Tràng Art',
      imageUrl: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80',
      price: 280000,
      originalPrice: 350000,
      discountPercent: 20,
      rating: 4.8,
      reviewCount: 34,
      soldCount: 95,
      availableQuantity: 50,
      freeShipping: false,
      categoryId: 'cat-gom-su',
      category: { id: 'cat-gom-su', name: 'Gốm Sứ Mỹ Nghệ', slug: 'gom-su-my-nghe' },
      seller: makeSellerSummary(MOCK_SHOPS[0]),
      isFeatured: false,
      isDeal: false,
      isNew: false,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-09-15T00:00:00.000Z',
    },
    {
      id: 'prod-bt-04',
      slug: 'dia-trang-tri-gom-hoa-bien-ngoc-bich',
      name: 'Đĩa Trưng Bày Nghệ Thuật Men Hỏa Biến Ngọc Bích Khung Gỗ',
      brand: 'Bát Tràng Art',
      imageUrl: 'https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?auto=format&fit=crop&w=600&q=80',
      price: 890000,
      originalPrice: 1100000,
      discountPercent: 19,
      rating: 4.9,
      reviewCount: 28,
      soldCount: 46,
      availableQuantity: 12,
      freeShipping: true,
      categoryId: 'cat-trang-tri',
      category: { id: 'cat-trang-tri', name: 'Đồ Decor Trang Trí', slug: 'do-decor-trang-tri' },
      seller: makeSellerSummary(MOCK_SHOPS[0]),
      isFeatured: true,
      isDeal: false,
      isNew: true,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-10-10T00:00:00.000Z',
    },
    {
      id: 'prod-bt-05',
      slug: 'bo-bat-dia-men-tro-xua-bat-trang',
      name: 'Bộ Bát Đĩa Men Tro Cổ 12 Món Phong Cách Bắc Bộ',
      brand: 'Bát Tràng Heritage',
      imageUrl: 'https://images.unsplash.com/photo-1610701596007-11502861dcfa?auto=format&fit=crop&w=600&q=80',
      price: 1450000,
      originalPrice: 1800000,
      discountPercent: 19,
      rating: 4.9,
      reviewCount: 65,
      soldCount: 118,
      availableQuantity: 20,
      freeShipping: true,
      categoryId: 'cat-gom-su',
      category: { id: 'cat-gom-su', name: 'Gốm Sứ Mỹ Nghệ', slug: 'gom-su-my-nghe' },
      seller: makeSellerSummary(MOCK_SHOPS[0]),
      isFeatured: false,
      isDeal: false,
      isNew: false,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-08-25T00:00:00.000Z',
    },
    {
      id: 'prod-bt-06',
      slug: 'den-xong-tinh-dau-gom-thau-quang',
      name: 'Đèn Xông Tinh Dầu Gốm Thấu Quang Vẽ Hoa Sen Bát Tràng',
      brand: 'Bát Tràng Art',
      imageUrl: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=600&q=80',
      price: 220000,
      originalPrice: 280000,
      discountPercent: 21,
      rating: 4.7,
      reviewCount: 42,
      soldCount: 160,
      availableQuantity: 80,
      freeShipping: false,
      categoryId: 'cat-trang-tri',
      category: { id: 'cat-trang-tri', name: 'Đồ Decor Trang Trí', slug: 'do-decor-trang-tri' },
      seller: makeSellerSummary(MOCK_SHOPS[0]),
      isFeatured: false,
      isDeal: false,
      isNew: false,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-07-12T00:00:00.000Z',
    },
    {
      id: 'prod-bt-07',
      slug: 'lu-huong-tram-men-ngoc-hoang-gia',
      name: 'Lư Đốt Trầm Gốm Men Ngọc Nắp Đồng Chạm Rồng Bát Tràng',
      brand: 'Bát Tràng Heritage',
      imageUrl: 'https://images.unsplash.com/photo-1598300042247-d088f8ab3a91?auto=format&fit=crop&w=600&q=80',
      price: 550000,
      originalPrice: 700000,
      discountPercent: 21,
      rating: 5.0,
      reviewCount: 38,
      soldCount: 82,
      availableQuantity: 15,
      freeShipping: true,
      categoryId: 'cat-trang-tri',
      category: { id: 'cat-trang-tri', name: 'Đồ Decor Trang Trí', slug: 'do-decor-trang-tri' },
      seller: makeSellerSummary(MOCK_SHOPS[0]),
      isFeatured: true,
      isDeal: false,
      isNew: true,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-10-18T00:00:00.000Z',
    },
    {
      id: 'prod-bt-08',
      slug: 'chau-cay-gom-men-moc-handmade',
      name: 'Chậu Cây Cảnh Men Mộc Bonsai Mini Gốm Bát Tràng',
      brand: 'Bát Tràng Art',
      imageUrl: 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=600&q=80',
      price: 180000,
      originalPrice: 220000,
      discountPercent: 18,
      rating: 4.6,
      reviewCount: 22,
      soldCount: 75,
      availableQuantity: 40,
      freeShipping: false,
      categoryId: 'cat-trang-tri',
      category: { id: 'cat-trang-tri', name: 'Đồ Decor Trang Trí', slug: 'do-decor-trang-tri' },
      seller: makeSellerSummary(MOCK_SHOPS[0]),
      isFeatured: false,
      isDeal: false,
      isNew: false,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-06-30T00:00:00.000Z',
    },
    {
      id: 'prod-bt-09',
      slug: 'bo-am-chen-tu-sa-dat-hiem',
      name: 'Ấm Tử Sa Đất Hiếm Khắc Thơ Chữ Hán Kèm 6 Chén Khay Trúc',
      brand: 'Bát Tràng Heritage',
      imageUrl: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=600&q=80',
      price: 1850000,
      originalPrice: 2200000,
      discountPercent: 16,
      rating: 5.0,
      reviewCount: 49,
      soldCount: 68,
      availableQuantity: 8,
      freeShipping: true,
      categoryId: 'cat-gom-su',
      category: { id: 'cat-gom-su', name: 'Gốm Sứ Mỹ Nghệ', slug: 'gom-su-my-nghe' },
      seller: makeSellerSummary(MOCK_SHOPS[0]),
      isFeatured: true,
      isDeal: false,
      isNew: false,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-09-02T00:00:00.000Z',
    },
    {
      id: 'prod-bt-10',
      slug: 'binh-hut-tai-loc-men-luc-bao',
      name: 'Bình Hút Tài Lộc Thuận Buồm Xuôi Gió Dát Vàng 24K',
      brand: 'Bát Tràng Heritage',
      imageUrl: 'https://images.unsplash.com/photo-1581783342308-f792dbdd27c5?auto=format&fit=crop&w=600&q=80',
      price: 3600000,
      originalPrice: 4200000,
      discountPercent: 14,
      rating: 5.0,
      reviewCount: 31,
      soldCount: 39,
      availableQuantity: 5,
      freeShipping: true,
      categoryId: 'cat-binh-hoa',
      category: { id: 'cat-binh-hoa', name: 'Bình Hoa Phong Thủy', slug: 'binh-hoa-phong-thuy' },
      seller: makeSellerSummary(MOCK_SHOPS[0]),
      isFeatured: true,
      isDeal: false,
      isNew: true,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-10-22T00:00:00.000Z',
    },
  ],

  // Shop 2: Leica Corner Hanoi
  'f9c3a220-41da-45e1-8722-12f8490a1901': [
    {
      id: 'prod-leica-01',
      slug: 'leica-m6-classic-rangefinder-silver',
      name: 'Leica M6 Classic 0.72x Silver Chrome 35mm Rangefinder (Mint 99%)',
      brand: 'Leica',
      imageUrl: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=600&q=80',
      price: 68000000,
      originalPrice: 75000000,
      discountPercent: 9,
      rating: 5.0,
      reviewCount: 142,
      soldCount: 38,
      availableQuantity: 3,
      freeShipping: true,
      categoryId: 'cat-may-anh',
      category: { id: 'cat-may-anh', name: 'Máy Ảnh Cao Cấp', slug: 'may-anh-cao-cap' },
      seller: makeSellerSummary(MOCK_SHOPS[1]),
      isFeatured: true,
      isDeal: false,
      isNew: false,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-10-12T00:00:00.000Z',
    },
    {
      id: 'prod-leica-02',
      slug: 'leica-summicron-m-35mm-f2-asph-v1',
      name: 'Ống Kính Leica Summicron-M 35mm f/2 ASPH V1 Black 6-bit Coded',
      brand: 'Leica',
      imageUrl: 'https://images.unsplash.com/photo-1617005082133-548c4dd27f35?auto=format&fit=crop&w=600&q=80',
      price: 52000000,
      originalPrice: 58000000,
      discountPercent: 10,
      rating: 5.0,
      reviewCount: 96,
      soldCount: 29,
      availableQuantity: 4,
      freeShipping: true,
      categoryId: 'cat-ong-kinh',
      category: { id: 'cat-ong-kinh', name: 'Ống Kính Nhiếp Ảnh', slug: 'ong-kinh-nhiep-anh' },
      seller: makeSellerSummary(MOCK_SHOPS[1]),
      isFeatured: true,
      isDeal: false,
      isNew: true,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-10-15T00:00:00.000Z',
    },
    {
      id: 'prod-leica-03',
      slug: 'leica-q2-monochrom-digital-camera',
      name: 'Máy Ảnh Kỹ Thuật Số Leica Q2 Monochrom Cảm Biến Full-Frame 47.3MP',
      brand: 'Leica',
      imageUrl: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=600&q=80',
      price: 115000000,
      originalPrice: 125000000,
      discountPercent: 8,
      rating: 5.0,
      reviewCount: 65,
      soldCount: 15,
      availableQuantity: 2,
      freeShipping: true,
      categoryId: 'cat-may-anh',
      category: { id: 'cat-may-anh', name: 'Máy Ảnh Cao Cấp', slug: 'may-anh-cao-cap' },
      seller: makeSellerSummary(MOCK_SHOPS[1]),
      isFeatured: true,
      isDeal: false,
      isNew: true,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-10-20T00:00:00.000Z',
    },
    {
      id: 'prod-leica-04',
      slug: 'leica-noctilux-m-50mm-f0-95-asph',
      name: 'Ống Kính Huyền Thoại Leica Noctilux-M 50mm f/0.95 ASPH Full Box',
      brand: 'Leica',
      imageUrl: 'https://images.unsplash.com/photo-1502920917128-1aa500764cbd?auto=format&fit=crop&w=600&q=80',
      price: 240000000,
      originalPrice: 265000000,
      discountPercent: 9,
      rating: 5.0,
      reviewCount: 38,
      soldCount: 7,
      availableQuantity: 1,
      freeShipping: true,
      categoryId: 'cat-ong-kinh',
      category: { id: 'cat-ong-kinh', name: 'Ống Kính Nhiếp Ảnh', slug: 'ong-kinh-nhiep-anh' },
      seller: makeSellerSummary(MOCK_SHOPS[1]),
      isFeatured: true,
      isDeal: false,
      isNew: false,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-09-10T00:00:00.000Z',
    },
    {
      id: 'prod-leica-05',
      slug: 'day-deo-da-may-anh-leica-artisan-artist',
      name: 'Dây Đeo Máy Ảnh Da Bò Thuộc Thảo Mộc Artisan & Artist ACAM-280',
      brand: 'Artisan & Artist',
      imageUrl: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=600&q=80',
      price: 3200000,
      originalPrice: 3800000,
      discountPercent: 15,
      rating: 4.9,
      reviewCount: 72,
      soldCount: 110,
      availableQuantity: 25,
      freeShipping: true,
      categoryId: 'cat-phu-kien',
      category: { id: 'cat-phu-kien', name: 'Phụ Kiện Nhiếp Ảnh', slug: 'phu-kien-nhiep-anh' },
      seller: makeSellerSummary(MOCK_SHOPS[1]),
      isFeatured: false,
      isDeal: false,
      isNew: false,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-08-14T00:00:00.000Z',
    },
    {
      id: 'prod-leica-06',
      slug: 'bao-da-nua-than-leica-m11-oberwerth',
      name: 'Bao Da Nửa Thân Handcrafted Cho Leica M10 / M11 Hãng Oberwerth',
      brand: 'Oberwerth',
      imageUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=600&q=80',
      price: 6500000,
      originalPrice: 7500000,
      discountPercent: 13,
      rating: 4.9,
      reviewCount: 45,
      soldCount: 54,
      availableQuantity: 8,
      freeShipping: true,
      categoryId: 'cat-phu-kien',
      category: { id: 'cat-phu-kien', name: 'Phụ Kiện Nhiếp Ảnh', slug: 'phu-kien-nhiep-anh' },
      seller: makeSellerSummary(MOCK_SHOPS[1]),
      isFeatured: false,
      isDeal: false,
      isNew: false,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-09-01T00:00:00.000Z',
    },
    {
      id: 'prod-leica-07',
      slug: 'leica-mp-0-72x-mechanical-film-camera',
      name: 'Leica MP 0.72x Black Paint Cơ Khí Thuần Túy 100% Brand New',
      brand: 'Leica',
      imageUrl: 'https://images.unsplash.com/photo-1452421822248-d4c2b47f0c81?auto=format&fit=crop&w=600&q=80',
      price: 135000000,
      originalPrice: 145000000,
      discountPercent: 7,
      rating: 5.0,
      reviewCount: 58,
      soldCount: 12,
      availableQuantity: 1,
      freeShipping: true,
      categoryId: 'cat-may-anh',
      category: { id: 'cat-may-anh', name: 'Máy Ảnh Cao Cấp', slug: 'may-anh-cao-cap' },
      seller: makeSellerSummary(MOCK_SHOPS[1]),
      isFeatured: true,
      isDeal: false,
      isNew: true,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-10-24T00:00:00.000Z',
    },
    {
      id: 'prod-leica-08',
      slug: 'kinh-loc-leica-e39-uv-ir-filter',
      name: 'Kính Lọc UV/IR Filter E39 Silver Rim Chính Hãng Leica Đức',
      brand: 'Leica',
      imageUrl: 'https://images.unsplash.com/photo-1510127034890-ba27508e9f1c?auto=format&fit=crop&w=600&q=80',
      price: 2600000,
      originalPrice: 3000000,
      discountPercent: 13,
      rating: 4.8,
      reviewCount: 24,
      soldCount: 65,
      availableQuantity: 14,
      freeShipping: false,
      categoryId: 'cat-phu-kien',
      category: { id: 'cat-phu-kien', name: 'Phụ Kiện Nhiếp Ảnh', slug: 'phu-kien-nhiep-anh' },
      seller: makeSellerSummary(MOCK_SHOPS[1]),
      isFeatured: false,
      isDeal: false,
      isNew: false,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-08-05T00:00:00.000Z',
    },
  ],

  // Shop 3: Vintage Camera Shop
  'a872110c-99d1-4190-8ba2-9988220011bb': [
    {
      id: 'prod-vin-01',
      slug: 'canon-ae-1-program-film-camera-50mm',
      name: 'Máy Ảnh Film Canon AE-1 Program Kèm Lens Canon FD 50mm f/1.8',
      brand: 'Canon',
      imageUrl: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=600&q=80',
      price: 3800000,
      originalPrice: 4200000,
      discountPercent: 9,
      rating: 4.3,
      reviewCount: 18,
      soldCount: 35,
      availableQuantity: 5,
      freeShipping: false,
      categoryId: 'cat-may-film',
      category: { id: 'cat-may-film', name: 'Máy Ảnh Film', slug: 'may-anh-film' },
      seller: makeSellerSummary(MOCK_SHOPS[2]),
      isFeatured: true,
      isDeal: false,
      isNew: false,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-09-10T00:00:00.000Z',
    },
    {
      id: 'prod-vin-02',
      slug: 'olympus-om-1-vintage-slr-camera',
      name: 'Máy Ảnh Cơ Olympus OM-1 Bạc Hoạt Động Cơ Khí Chuẩn Xác',
      brand: 'Olympus',
      imageUrl: 'https://images.unsplash.com/photo-1495707902641-75cac588d2e9?auto=format&fit=crop&w=600&q=80',
      price: 3200000,
      originalPrice: 3500000,
      discountPercent: 8,
      rating: 4.1,
      reviewCount: 12,
      soldCount: 22,
      availableQuantity: 3,
      freeShipping: false,
      categoryId: 'cat-may-film',
      category: { id: 'cat-may-film', name: 'Máy Ảnh Film', slug: 'may-anh-film' },
      seller: makeSellerSummary(MOCK_SHOPS[2]),
      isFeatured: false,
      isDeal: false,
      isNew: false,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-09-15T00:00:00.000Z',
    },
    {
      id: 'prod-vin-03',
      slug: 'film-kodak-ultramax-400-36-kieu',
      name: 'Cuộn Film Chụp Ảnh Kodak UltraMax 400 Color 35mm Date Mới',
      brand: 'Kodak',
      imageUrl: 'https://images.unsplash.com/photo-1542038784456-1ea8e935640e?auto=format&fit=crop&w=600&q=80',
      price: 245000,
      originalPrice: 280000,
      discountPercent: 12,
      rating: 4.6,
      reviewCount: 45,
      soldCount: 180,
      availableQuantity: 100,
      freeShipping: false,
      categoryId: 'cat-phu-kien-film',
      category: { id: 'cat-phu-kien-film', name: 'Cuộn Film & Phụ Kiện', slug: 'cuon-film-phu-kien' },
      seller: makeSellerSummary(MOCK_SHOPS[2]),
      isFeatured: false,
      isDeal: false,
      isNew: true,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-10-05T00:00:00.000Z',
    },
    {
      id: 'prod-vin-04',
      slug: 'film-fujifilm-c200-nhat-ban',
      name: 'Film Màu Fujifilm C200 36 Kiểu Bản Xuất Nhật Nội Địa',
      brand: 'Fujifilm',
      imageUrl: 'https://images.unsplash.com/photo-1500485035595-cbe6f645feb1?auto=format&fit=crop&w=600&q=80',
      price: 290000,
      originalPrice: 320000,
      discountPercent: 9,
      rating: 4.8,
      reviewCount: 38,
      soldCount: 140,
      availableQuantity: 80,
      freeShipping: false,
      categoryId: 'cat-phu-kien-film',
      category: { id: 'cat-phu-kien-film', name: 'Cuộn Film & Phụ Kiện', slug: 'cuon-film-phu-kien' },
      seller: makeSellerSummary(MOCK_SHOPS[2]),
      isFeatured: false,
      isDeal: false,
      isNew: false,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-09-22T00:00:00.000Z',
    },
    {
      id: 'prod-vin-05',
      slug: 'may-anh-pns-ricoh-gr1v-vintage',
      name: 'Máy Ảnh Film Point & Shoot Cao Cấp Ricoh GR1v Lens 28mm f/2.8',
      brand: 'Ricoh',
      imageUrl: 'https://images.unsplash.com/photo-1563861826100-9cb868fdbe1c?auto=format&fit=crop&w=600&q=80',
      price: 14500000,
      originalPrice: 16000000,
      discountPercent: 9,
      rating: 4.5,
      reviewCount: 8,
      soldCount: 6,
      availableQuantity: 2,
      freeShipping: true,
      categoryId: 'cat-may-film',
      category: { id: 'cat-may-film', name: 'Máy Ảnh Film', slug: 'may-anh-film' },
      seller: makeSellerSummary(MOCK_SHOPS[2]),
      isFeatured: true,
      isDeal: false,
      isNew: false,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-08-18T00:00:00.000Z',
    },
    {
      id: 'prod-vin-06',
      slug: 'hop-chong-am-may-anh-wonderful-12l',
      name: 'Hộp Chống Ẩm Máy Ảnh 12L Kèm Đồng Hồ Đo Độ Ẩm & Túi Hạt Hút Ẩm',
      brand: 'Wonderful',
      imageUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=80',
      price: 450000,
      originalPrice: 550000,
      discountPercent: 18,
      rating: 4.2,
      reviewCount: 15,
      soldCount: 48,
      availableQuantity: 20,
      freeShipping: false,
      categoryId: 'cat-phu-kien-film',
      category: { id: 'cat-phu-kien-film', name: 'Cuộn Film & Phụ Kiện', slug: 'cuon-film-phu-kien' },
      seller: makeSellerSummary(MOCK_SHOPS[2]),
      isFeatured: false,
      isDeal: false,
      isNew: false,
      dealSoldPercent: null,
      status: 'ACTIVE',
      createdAt: '2026-09-05T00:00:00.000Z',
    },
  ],
}

// -------------------------------------------------------------
// MOCK LIVE AUCTIONS (FOR SHOP 1 & SHOP 2)
// -------------------------------------------------------------

export const MOCK_SHOP_AUCTIONS: Record<string, Auction[]> = {
  // Shop 1: Gốm Sứ Bát Tràng Store
  'e4b2d180-87ef-4d32-9cb1-80a5e8a93112': [
    {
      id: 'auc-bt-01',
      status: 'LIVE',
      product: {
        name: 'Đĩa Cổ Men Rạn Gốm Lam Huế Khảm Xà Cừ Triều Nguyễn Thế Kỷ 19',
        slug: 'dia-co-men-ran-gom-lam-hue-kham-xa-cu',
        imageUrl: 'https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?auto=format&fit=crop&w=600&q=80',
        categoryId: 'cat-gom-su',
      },
      seller: makeSellerSummary(MOCK_SHOPS[0]),
      startPrice: 5000000,
      currentPrice: 8500000,
      bidStep: 200000,
      minNextBid: 8700000,
      bidCount: 18,
      bidderCount: 9,
      highestBidderId: 'user-collector-99',
      highestBidderMasked: 'H***g',
      isSpotlight: true,
      startTime: null,
      endTime: new Date(Date.now() + 45 * 60 * 1000).toISOString(), // Còn 45 phút
    },
    {
      id: 'auc-bt-02',
      status: 'LIVE',
      product: {
        name: 'Lục Bình Men Hỏa Biến Đại Cỡ Luyện Kim Độc Bản 1m2 Kèm Chứng Thư',
        slug: 'luc-binh-men-hoa-bien-dai-co-luyen-kim',
        imageUrl: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=600&q=80',
        categoryId: 'cat-binh-hoa',
      },
      seller: makeSellerSummary(MOCK_SHOPS[0]),
      startPrice: 12000000,
      currentPrice: 15600000,
      bidStep: 500000,
      minNextBid: 16100000,
      bidCount: 12,
      bidderCount: 6,
      highestBidderId: 'user-art-lover',
      highestBidderMasked: 'M***h',
      isSpotlight: false,
      startTime: null,
      endTime: new Date(Date.now() + 180 * 60 * 1000).toISOString(), // Còn 3 giờ
    },
  ],

  // Shop 2: Leica Corner Hanoi
  'f9c3a220-41da-45e1-8722-12f8490a1901': [
    {
      id: 'auc-leica-01',
      status: 'LIVE',
      product: {
        name: 'Leica M3 Single Stroke Black Paint 1958 Serial 96xxxx Original',
        slug: 'leica-m3-single-stroke-black-paint-1958',
        imageUrl: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=600&q=80',
        categoryId: 'cat-may-anh',
      },
      seller: makeSellerSummary(MOCK_SHOPS[1]),
      startPrice: 120000000,
      currentPrice: 158000000,
      bidStep: 2000000,
      minNextBid: 160000000,
      bidCount: 26,
      bidderCount: 11,
      highestBidderId: 'user-leica-pro',
      highestBidderMasked: 'K***a',
      isSpotlight: true,
      startTime: null,
      endTime: new Date(Date.now() + 25 * 60 * 1000).toISOString(), // Còn 25 phút
    },
    {
      id: 'auc-leica-02',
      status: 'LIVE',
      product: {
        name: 'Ống Kính Leica 50mm f/1.2 Noctilux 1st Edition Steel Rim 1966',
        slug: 'ong-kinh-leica-50mm-f1-2-noctilux-1st-edition',
        imageUrl: 'https://images.unsplash.com/photo-1617005082133-548c4dd27f35?auto=format&fit=crop&w=600&q=80',
        categoryId: 'cat-ong-kinh',
      },
      seller: makeSellerSummary(MOCK_SHOPS[1]),
      startPrice: 200000000,
      currentPrice: 245000000,
      bidStep: 5000000,
      minNextBid: 250000000,
      bidCount: 15,
      bidderCount: 7,
      highestBidderId: 'user-swiss-collector',
      highestBidderMasked: 'P***g',
      isSpotlight: true,
      startTime: null,
      endTime: new Date(Date.now() + 120 * 60 * 1000).toISOString(), // Còn 2 giờ
    },
  ],

  // Shop 3: Vintage Camera Shop (Không có phiên đấu giá nào)
  'a872110c-99d1-4190-8ba2-9988220011bb': [],
}

// -------------------------------------------------------------
// HELPER QUERY FUNCTIONS (MOCK DATA ACCESS)
// -------------------------------------------------------------

export function getMockShop(idOrSlug: string): ShopProfile | null {
  const normalized = idOrSlug.trim().toLowerCase()
  const found = MOCK_SHOPS.find(
    (s) => s.id.toLowerCase() === normalized || s.slug.toLowerCase() === normalized
  )
  return found ?? null
}

export function getMockShopProducts(
  idOrSlug: string,
  query: ShopProductQuery = {}
): {
  items: Product[]
  meta: { page: number; limit: number; totalItems: number; totalPages: number }
} {
  const shop = getMockShop(idOrSlug)
  if (!shop) {
    return { items: [], meta: { page: 1, limit: 12, totalItems: 0, totalPages: 0 } }
  }

  let list = [...(MOCK_SHOP_PRODUCTS[shop.id] ?? [])]

  // Filter: Keyword (tên sản phẩm hoặc brand)
  if (query.keyword && query.keyword.trim() !== '') {
    const kw = query.keyword.trim().toLowerCase()
    list = list.filter((p) => p.name.toLowerCase().includes(kw) || p.brand?.toLowerCase().includes(kw))
  }

  // Filter: CategoryId
  if (query.categoryId && query.categoryId.trim() !== '') {
    list = list.filter((p) => p.categoryId === query.categoryId || p.category?.slug === query.categoryId)
  }

  // Filter: Min Price
  if (typeof query.minPrice === 'number' && query.minPrice > 0) {
    list = list.filter((p) => p.price >= (query.minPrice as number))
  }

  // Filter: Max Price
  if (typeof query.maxPrice === 'number' && query.maxPrice > 0) {
    list = list.filter((p) => p.price <= (query.maxPrice as number))
  }

  // Sort
  if (query.sort === 'price_asc') {
    list.sort((a, b) => a.price - b.price)
  } else if (query.sort === 'price_desc') {
    list.sort((a, b) => b.price - a.price)
  } else if (query.sort === 'popular') {
    list.sort((a, b) => b.soldCount - a.soldCount)
  } else {
    // Default / newest
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }

  // Pagination
  const page = Math.max(1, query.page ?? 1)
  const limit = Math.max(1, query.limit ?? 12)
  const totalItems = list.length
  const totalPages = Math.ceil(totalItems / limit)
  const startIndex = (page - 1) * limit
  const items = list.slice(startIndex, startIndex + limit)

  return {
    items,
    meta: {
      page,
      limit,
      totalItems,
      totalPages,
    },
  }
}

export function getMockShopAuctions(idOrSlug: string): Auction[] {
  const shop = getMockShop(idOrSlug)
  if (!shop) return []
  return MOCK_SHOP_AUCTIONS[shop.id] ?? []
}

export function getMockShopCategories(idOrSlug: string): ShopCategoryItem[] {
  const shop = getMockShop(idOrSlug)
  if (!shop) return []
  const products = MOCK_SHOP_PRODUCTS[shop.id] ?? []

  const categoryMap = new Map<string, ShopCategoryItem>()
  for (const p of products) {
    if (p.category) {
      const existing = categoryMap.get(p.category.id)
      if (existing) {
        existing.count += 1
      } else {
        categoryMap.set(p.category.id, {
          id: p.category.id,
          name: p.category.name,
          slug: p.category.slug,
          count: 1,
        })
      }
    }
  }

  return Array.from(categoryMap.values())
}
