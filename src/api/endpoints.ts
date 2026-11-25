// TOÀN BỘ đường dẫn API của Nexus nằm ở đây, theo api-docs-nexus-specification.md.
// Không viết cứng URL ở chỗ khác. BE đổi đường dẫn thì chỉ sửa file này.
// Các URL đều tương đối với VITE_API_BASE_URL (mặc định /api/v1).

export const ENDPOINTS = {
  auth: {
    register: '/auth/register',
    login: '/auth/login',
    googleLogin: '/auth/google',
    refresh: '/auth/refresh',
    logout: '/auth/logout',
    me: '/auth/me',
    // TODO: BE chưa thiết kế 3 endpoint quên mật khẩu, đây là đề xuất (Issue 4)
    forgotPassword: '/auth/forgot-password',
    verifyResetOtp: '/auth/verify-reset-otp',
    resetPassword: '/auth/reset-password',
  },

  users: {
    profile: '/users/profile',
    changePassword: '/users/change-password',
    addresses: '/users/addresses',
    address: (id: string) => `/users/addresses/${id}`,
  },

  catalog: {
    categories: '/catalog/categories',
    products: '/catalog/products',
    product: (slug: string) => `/catalog/products/${slug}`,
  },

  cart: {
    root: '/commerce/cart',
    // POST thêm món; PATCH { skuId, quantity } đổi số lượng, quantity 0 là xoá món (BE 4de7217)
    items: '/commerce/cart/items',
  },

  // Sprint 3.1 (kế hoạch BE 23/10, mục 4.1)
  orders: {
    checkout: '/commerce/orders/checkout',
    list: '/commerce/orders',
    detail: (id: string) => `/commerce/orders/${id}`,
    cancel: (id: string) => `/commerce/orders/${id}/cancel`,
    // Người mua xác nhận đã nhận hàng → COMPLETED (BE f54c8eb, :id là UUID)
    complete: (id: string) => `/commerce/orders/${id}/complete`,
    // Người mua nhập tài khoản nhận hoàn tiền (BE 9dfb9e3, id UUID của đơn)
    refundAccount: (id: string) => `/commerce/orders/${id}/refund-account`,
    // Báo giá ship GHN theo giỏ đang chọn + địa chỉ ghn_v3 đã lưu (BE ee83576)
    shippingQuote: '/commerce/orders/shipping-quote',
  },

  payments: {
    payosLink: '/commerce/payments/payos/create-link',
  },

  // Seller Hub: sản phẩm của chính Seller (NEX-203, BE 7d846ad). SKU sửa riêng qua catalog/skus
  sellerProducts: {
    list: '/catalog/seller/products',
    detail: (id: string) => `/catalog/seller/products/${id}`,
    status: (id: string) => `/catalog/seller/products/${id}/status`,
    skus: (productId: string) => `/catalog/products/${productId}/skus`,
    sku: (id: string) => `/catalog/skus/${id}`,
    // Nhập nhiều sản phẩm bằng file CSV (multipart, trường "file"). BE CHƯA CÓ (kế hoạch Seller Shop §2.4)
    bulk: '/catalog/seller/products/bulk',
  },

  // Tải ảnh / file 3D lên (BE @Controller('api/v1/media')), trả { url, key, size, mimetype }
  media: {
    upload: '/media/upload',
    // File 3D .glb (≤ 15MB, folder mặc định models-3d) cho trang đấu giá (BE 51ed6a3)
    upload3d: '/media/upload-3d',
  },

  // Seller Hub: đơn của shop (NEX-FAST, demo 05/11). Danh sách / chi tiết: Khoa; confirm / ship: Hoàng (chưa có)
  sellerOrders: {
    list: '/commerce/seller/orders',
    detail: (id: string) => `/commerce/seller/orders/${id}`,
    confirm: (id: string) => `/commerce/seller/orders/${id}/confirm`,
    ship: (id: string) => `/commerce/seller/orders/${id}/ship`,
    // BE tạo vận đơn GHN thật (sandbox) rồi chuyển SHIPPED (Minh, 19454fb)
    ghnShip: (id: string) => `/commerce/seller/orders/${id}/ghn-ship`,
  },

  // Support Desk (demo 09/11, Khoa): đơn toàn sàn, huỷ đơn, quy trình hoàn tiền. Role ADMIN / STAFF
  support: {
    orders: '/commerce/support/orders',
    order: (id: string) => `/commerce/support/orders/${id}`,
    cancelOrder: (id: string) => `/commerce/support/orders/${id}/cancel`,
    refunds: '/commerce/support/refunds',
    processRefund: (id: string) => `/commerce/support/refunds/${id}/process`,
    confirmRefund: (id: string) => `/commerce/support/refunds/${id}/confirm-transferred`,
    rejectRefund: (id: string) => `/commerce/support/refunds/${id}/reject`,
    // Support xác nhận đã giao (BE f54c8eb), :id là UUID
    markDelivered: (id: string) => `/commerce/support/orders/${id}/mark-delivered`,
  },

  // GHN: địa chỉ + phí ship (Hoàng, nhánh codex/dev3-ghn-checkout chưa merge). Cần đăng nhập
  shipping: {
    provinces: '/fulfillment/shipping/locations/provinces',
    districts: '/fulfillment/shipping/locations/districts',
    wards: '/fulfillment/shipping/locations/wards',
    fee: '/fulfillment/shipping/calculate-fee',
    // Địa chỉ mới 2 cấp của GHN (Tỉnh → Phường), BE ee83576
    provincesV2: '/fulfillment/shipping/locations/v2/provinces',
    wardsV2: '/fulfillment/shipping/locations/v2/wards',
  },

  // Khiếu nại 72 giờ (Duy, BE 86aa09a). Xem và gửi dùng chung /dispute (BE 78915e9; /disputes cũ chỉ giữ tạm)
  disputes: {
    create: (orderId: string) => `/commerce/orders/${orderId}/dispute`,
    getByOrder: (orderId: string) => `/commerce/orders/${orderId}/dispute`,
    list: '/commerce/support/disputes',
    resolve: (id: string) => `/commerce/support/disputes/${id}/resolve`,
  },

  // Seller Hub: tồn kho (Khoa, a6280fe)
  sellerInventory: {
    list: '/fulfillment/seller/inventory',
    adjust: '/fulfillment/seller/inventory/adjust',
    // 4 số tổng của cả shop (BE fd748ad)
    summary: '/fulfillment/seller/inventory/summary',
    // Lịch sử kho + giảm kho thủ công (BE 032e993, Duy)
    history: '/fulfillment/seller/inventory/history',
    decrease: '/fulfillment/seller/inventory/adjust/decrease',
  },

  // Shop công khai và shop của chính seller. BE CHƯA CÓ (kế hoạch Seller Shop §2.2, §2.3)
  shops: {
    // Top Sellers ở Home (BE-TS-01): BE phải khai báo route này TRƯỚC :shop
    trusted: '/catalog/shops/trusted',
    detail: (idOrSlug: string) => `/catalog/shops/${idOrSlug}`,
    products: (idOrSlug: string) => `/catalog/shops/${idOrSlug}/products`,
    auctions: (idOrSlug: string) => `/catalog/shops/${idOrSlug}/auctions`,
    reviews: (idOrSlug: string) => `/catalog/shops/${encodeURIComponent(idOrSlug)}/reviews`,
    follow: (idOrSlug: string) => `/catalog/shops/${encodeURIComponent(idOrSlug)}/follow`,
  },

  // Đánh giá sản phẩm & phản hồi của chủ shop (BE-REV-01 Khoa, f88296c / 0adcd56)
  reviews: {
    create: '/catalog/reviews',
    byProduct: (slug: string) => `/catalog/products/${encodeURIComponent(slug)}/reviews`,
    byShop: (shop: string) => `/catalog/shops/${encodeURIComponent(shop)}/reviews`,
    sellerReply: (reviewId: string) => `/catalog/seller/reviews/${encodeURIComponent(reviewId)}/reply`,
  },

  // Tương tác người mua: theo dõi shop & danh sách yêu thích (BE-ENG-01 Hoàng, 17b690a)
  engagement: {
    shopFollow: (shop: string) => `/catalog/shops/${encodeURIComponent(shop)}/follow`,
    wishlist: '/catalog/wishlist',
    wishlistItem: (productId: string) => `/catalog/wishlist/${encodeURIComponent(productId)}`,
  },
  sellerShop: {
    register: '/identity/seller/register',
    me: '/identity/seller/shop/me',
    // Lịch sử cộng / trừ điểm uy tín shop (BE-ANL-01 Duy, b4582d2)
    reputationHistory: '/identity/seller/shop/me/reputation-history',
    // Seller tự đóng shop (BE df179ce): không có body, đã đóng thì trả lại shop như cũ
    close: '/identity/seller/shop/me/close',
  },

  // Thống kê tổng quan người bán (BE-ANL-01 Duy, 1bb229d)
  sellerDashboard: {
    stats: '/commerce/seller/dashboard/stats',
  },

  // Sprint 3.2 (kế hoạch BE 23/10, mục 4.1): đổi từ /auction/sessions sang /auctions
  auction: {
    list: '/auctions',
    detail: (id: string) => `/auctions/${id}`,
    create: '/auctions',
    bids: (id: string) => `/auctions/${id}/bids`,
    myParticipations: '/auctions/me/participations',
  },

  fulfillment: {
    track: (trackingCode: string) => `/fulfillment/shipments/track/${trackingCode}`,
    refunds: '/fulfillment/refunds',
  },

  // Chat 1-1 người mua ↔ shop (BE main f31bfaf). Realtime qua socket namespace /chat (api/socket.ts)
  chat: {
    conversations: '/chat/conversations',
    messages: (conversationId: string) => `/chat/conversations/${conversationId}/messages`,
    read: (conversationId: string) => `/chat/conversations/${conversationId}/read`,
    unreadSummary: '/chat/unread-summary',
  },

  // Trợ lý mua sắm AI (plan chatbox v2 mục 4.5, BE chưa làm)
  ai: {
    chat: '/ai/chat',
  },

  // Thông báo trong app (BE d1223fe). Realtime qua socket namespace /notification (api/socket.ts)
  notifications: {
    list: '/notifications',
    unreadCount: '/notifications/unread-count',
    read: (id: string) => `/notifications/${id}/read`,
    readAll: '/notifications/read-all',
    // Chỉ BUYER / SELLER (quyền NOTIFICATION.MANAGE_PREFERENCE)
    preferences: '/notifications/preferences',
  },

  // Flash Deal (BE-FD-02, công khai)
  flashDeals: {
    active: '/flash-deals/active',
    campaigns: '/flash-deals/campaigns',
  },

  // Seller tự đăng ký SKU vào Flash Deal (kế hoạch 23/11, BE-FDR-02; quyền FLASH_DEAL.REGISTER)
  sellerFlashDeals: {
    campaigns: '/catalog/seller/flash-deals/campaigns',
    campaign: (id: string) => `/catalog/seller/flash-deals/campaigns/${id}`,
    eligibleSkus: (id: string) => `/catalog/seller/flash-deals/campaigns/${id}/eligible-skus`,
    register: (id: string) => `/catalog/seller/flash-deals/campaigns/${id}/registrations`,
    registration: (registrationId: string) => `/catalog/seller/flash-deals/registrations/${registrationId}`,
  },

  // Ví Coin (BE-COIN-01/02): 1 Coin = 1₫, dùng giảm giá khi thanh toán
  coins: {
    me: '/coins/me',
    transactions: '/coins/me/transactions',
  },

  admin: {
    dashboardStats: '/admin/dashboard/stats',
    users: '/admin/users',
    user: (id: string) => `/admin/users/${id}`,
    lockUser: (id: string) => `/admin/users/${id}/lock`,
    unlockUser: (id: string) => `/admin/users/${id}/unlock`,
    userRoles: (id: string) => `/admin/users/${id}/roles`,
    userRole: (id: string, roleCode: string) => `/admin/users/${id}/roles/${roleCode}`,
    // GET: cây danh mục gồm cả danh mục đang ẩn (BE e5ed872)
    categories: '/admin/categories',
    category: (id: string) => `/admin/categories/${id}`,
    // Quản lý shop trên sàn (AdminShopController, BE 60bad56)
    shops: '/admin/shops',
    shop: (id: string) => `/admin/shops/${id}`,
    shopStatus: (id: string) => `/admin/shops/${id}/status`,
    analyticsOverview: '/admin/analytics/overview',
    // Admin huỷ phiên đấu giá bất kỳ trừ phiên đã chốt / đã huỷ (BE 51ed6a3, quyền AUCTION.ADMIN_CANCEL)
    // Admin Auction Monitor (quyền AUCTION.ADMIN_LIST)
    auctions: '/admin/auctions',
    auction: (idOrCode: string) => `/admin/auctions/${idOrCode}`,
    cancelAuction: (idOrCode: string) => `/admin/auctions/${idOrCode}/cancel`,
    // Admin Flash Deals (FE-FD-03, BE-FD-03: FLASH_DEAL.LIST / MANAGE / CANCEL)
    flashDeals: '/admin/flash-deals',
    flashDeal: (id: string) => `/admin/flash-deals/${id}`,
    flashDealItems: (id: string) => `/admin/flash-deals/${id}/items`,
    flashDealItem: (id: string, itemId: string) => `/admin/flash-deals/${id}/items/${itemId}`,
    cancelFlashDeal: (id: string) => `/admin/flash-deals/${id}/cancel`,
    // Duyệt đăng ký của seller (kế hoạch 23/11, BE-FDR-03)
    flashDealInvite: (id: string) => `/admin/flash-deals/${id}/invite-sellers`,
    flashDealRegistrations: (id: string) => `/admin/flash-deals/${id}/registrations`,
    approveFlashDealRegistration: (id: string, registrationId: string) => `/admin/flash-deals/${id}/registrations/${registrationId}/approve`,
    rejectFlashDealRegistration: (id: string, registrationId: string) => `/admin/flash-deals/${id}/registrations/${registrationId}/reject`,
    penalize: (userId: string) => `/admin/users/${userId}/penalize`,
    auditLogs: '/admin/audit-logs',
  },
} as const
