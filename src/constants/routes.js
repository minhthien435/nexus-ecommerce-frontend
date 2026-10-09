// Mọi đường dẫn trang của FE. Dùng ROUTES.xxx thay vì viết cứng chuỗi '/login'.
// Danh sách đầy đủ theo sitemap trong stitch-setup.md (A4); trang nào chưa làm thì để sẵn.
export const ROUTES = {
  home: '/',
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',

  search: '/search',
  product: (slug) => `/product/${slug}`,
  auctions: '/auctions',
  auction: (id) => `/auctions/${id}`,
  cart: '/cart',
  shop: (id) => `/shop/${id}`,
  checkout: '/checkout',

  account: {
    orders: '/account/orders',
    profile: '/account/profile',
    notifications: '/account/notifications',
  },

  seller: '/seller',
  admin: '/admin',
  support: '/support',

  help: '/help',
  about: '/about',
  terms: '/terms',
  privacy: '/privacy',
}
