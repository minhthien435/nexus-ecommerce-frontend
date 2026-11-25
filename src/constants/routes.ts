// Mọi đường dẫn trang của FE. Dùng ROUTES.xxx thay vì viết cứng chuỗi '/login'.
// Danh sách đầy đủ theo sitemap trong stitch-setup.md (A4); trang nào chưa làm thì để sẵn.
export const ROUTES = {
  // Landing page giới thiệu Nexus (khách chưa đăng nhập). Đã đăng nhập thì tự chuyển sang home.
  landing: '/',
  // Home page mua sắm: các mục đấu giá, sản phẩm, flash deals... Đăng nhập xong cũng về đây.
  home: '/home',
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',

  search: '/search',
  // Tất cả deal của đợt Flash Sale đang chạy + tab khung giờ (FE-FD-01)
  flashDeals: '/flash-deals',
  product: (slug: string) => `/product/${slug}`,
  auctions: '/auctions',
  auction: (id: string) => `/auctions/${id}`,
  cart: '/cart',
  wishlist: '/wishlist',
  shop: (id: string) => `/shop/${id}`,
  checkout: '/checkout',
  // FE-305: trả tiền đơn chờ thanh toán, kết quả (COD đi thẳng tới checkoutResult)
  checkoutPayment: '/checkout/payment',
  checkoutResult: '/checkout/result',
  // PayOS đưa người dùng quay về đây (PAYOS_RETURN_URL / PAYOS_CANCEL_URL của BE), cùng trang kết quả
  checkoutPaymentResult: '/checkout/payment-result',

  account: {
    orders: '/account/orders',
    order: (id: string) => `/account/orders/${id}`,
    auctions: '/account/auctions',
    profile: '/account/profile',
    notifications: '/account/notifications',
    // Ví Coin: số dư và lịch sử (FE-COIN-01a)
    coins: '/account/coins',
  },

  // Khu Seller (StaffLayout, FE-301). Trang chưa làm hiện Coming soon: sản phẩm FE-302, tồn kho FE-303,
  // phiên đấu giá FE-309, đơn của shop FE-405
  seller: '/seller',
  sellerProducts: '/seller/products',
  sellerProductNew: '/seller/products/new',
  // Sửa sản phẩm theo slug (không để lộ id); BE cb3a736 tra được cả id lẫn slug
  sellerProductEdit: (slug: string) => `/seller/products/${slug}/edit`,
  sellerInventory: '/seller/inventory',
  // Hồ sơ shop của seller (kế hoạch Seller Shop). sellerRegister: người mua mở shop, ngoài khung Seller Hub (Nguyên)
  sellerShop: '/seller/shop',
  sellerRegister: '/seller/register',
  sellerAuctions: '/seller/auctions',
  // Seller tự đăng ký SKU vào Flash Deal (kế hoạch 23/11)
  sellerFlashDeals: '/seller/flash-deals',
  sellerFlashDeal: (campaignId: string) => `/seller/flash-deals/${campaignId}`,
  sellerAuctionNew: '/seller/auctions/new',
  sellerOrders: '/seller/orders',
  sellerOrder: (id: string) => `/seller/orders/${id}`,
  sellerMessages: '/seller/messages',
  admin: '/admin',
  adminUsers: '/admin/users',
  adminShops: '/admin/shops',
  adminCategories: '/admin/categories',
  adminAuctions: '/admin/auctions',
  adminFlashDeals: '/admin/flash-deals',
  // Khu Support (StaffLayout, FE-301): xử lý đơn và khiếu nại, sprint sau
  support: '/support',
  supportOrders: '/support/orders',
  // Chi tiết đơn theo mã đơn (ORD-…), không để lộ id
  supportOrder: (orderNumber: string) => `/support/orders/${orderNumber}`,
  supportRefunds: '/support/refunds',
  supportDisputes: '/support/disputes',

  help: '/help',
  about: '/about',
  terms: '/terms',
  privacy: '/privacy',
} as const
