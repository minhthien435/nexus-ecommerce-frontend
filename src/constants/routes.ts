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
  product: (slug: string) => `/product/${slug}`,
  auctions: '/auctions',
  auction: (id: string) => `/auctions/${id}`,
  cart: '/cart',
  shop: (id: string) => `/shop/${id}`,
  checkout: '/checkout',
  // FE-302 (Nguyên): trả tiền đơn chờ thanh toán, kết quả thanh toán. Chưa làm thì hiện Coming soon
  checkoutPayment: '/checkout/payment',
  checkoutResult: '/checkout/result',

  account: {
    orders: '/account/orders',
    order: (id: string) => `/account/orders/${id}`,
    profile: '/account/profile',
    notifications: '/account/notifications',
  },

  seller: '/seller',
  sellerProducts: '/seller/products',
  sellerAuctions: '/seller/auctions',
  // FE-307: Seller tạo phiên đấu giá
  sellerAuctionNew: '/seller/auctions/new',
  sellerOrders: '/seller/orders',
  admin: '/admin',
  adminUsers: '/admin/users',
  adminCategories: '/admin/categories',
  support: '/support',

  help: '/help',
  about: '/about',
  terms: '/terms',
  privacy: '/privacy',
} as const
