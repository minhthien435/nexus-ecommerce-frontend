import { createBrowserRouter, Navigate } from 'react-router'
import StaffLayout from '@/components/layout/StaffLayout'
import AdminDashboardPage from '@/pages/admin/AdminDashboardPage'
import AdminAuctionsPage from '@/pages/admin/AdminAuctionsPage'
import AdminFlashDealsPage from '@/pages/admin/AdminFlashDealsPage'
import AdminCategoriesPage from '@/pages/admin/AdminCategoriesPage'
import AdminShopsPage from '@/pages/admin/AdminShopsPage'
import AdminUsersPage from '@/pages/admin/AdminUsersPage'
import AuthLayout from '@/components/layout/AuthLayout'
import LandingLayout from '@/components/layout/LandingLayout'
import MainLayout from '@/components/layout/MainLayout'
import { ROUTES } from '@/constants/routes'
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage'
import LoginPage from '@/pages/auth/LoginPage'
import RegisterPage from '@/pages/auth/RegisterPage'
import ComingSoonPage from '@/pages/errors/ComingSoonPage'
import NotFoundPage from '@/pages/errors/NotFoundPage'
import RouteErrorPage from '@/pages/errors/RouteErrorPage'
import HomePage from '@/pages/home/HomePage'
import LandingPage from '@/pages/landing/LandingPage'
import CartPage from '@/pages/cart/CartPage'
import CheckoutPage from '@/pages/checkout/CheckoutPage'
import PaymentPage from '@/pages/checkout/PaymentPage'
import PaymentResultPage from '@/pages/checkout/PaymentResultPage'
import MyAuctionsPage from '@/pages/account/MyAuctionsPage'
import OrderDetailPage from '@/pages/account/OrderDetailPage'
import OrdersPage from '@/pages/account/OrdersPage'
import NotificationsPage from '@/pages/account/NotificationsPage'
import CoinsPage from '@/pages/account/CoinsPage'
import ProfilePage from '@/pages/account/ProfilePage'
import WishlistPage from '@/pages/account/WishlistPage'
import AuctionListPage from '@/pages/auction/AuctionListPage'
import AuctionDetailPage from '@/pages/auction/AuctionDetailPage'
import ProductDetailPage from '@/pages/catalog/ProductDetailPage'
import SearchPage from '@/pages/catalog/SearchPage'
import FlashDealsPage from '@/pages/catalog/FlashDealsPage'
import ShopDetailPage from '@/pages/shop/ShopDetailPage'
import CreateAuctionPage from '@/pages/seller/CreateAuctionPage'
import SellerAuctionListPage from '@/pages/seller/SellerAuctionListPage'
import SellerDashboardPage from '@/pages/seller/SellerDashboardPage'
import SellerFlashDealCampaignPage from '@/pages/seller/SellerFlashDealCampaignPage'
import SellerFlashDealsPage from '@/pages/seller/SellerFlashDealsPage'
import SellerInventoryPage from '@/pages/seller/SellerInventoryPage'
import SellerRegisterPage from '@/pages/seller/SellerRegisterPage'
import SellerShopPage from '@/pages/seller/SellerShopPage'
import SellerProductFormPage from '@/pages/seller/SellerProductFormPage'
import SellerProductsPage from '@/pages/seller/SellerProductsPage'
import SellerOrdersPage from '@/pages/seller/SellerOrdersPage'
import SellerMessagesPage from '@/pages/seller/SellerMessagesPage'
import SupportOrderDetailPage from '@/pages/support/SupportOrderDetailPage'
import SupportOrdersPage from '@/pages/support/SupportOrdersPage'
import SupportRefundsPage from '@/pages/support/SupportRefundsPage'
import SupportDisputesPage from '@/pages/support/SupportDisputesPage'
import SellerOrderDetailPage from '@/pages/seller/SellerOrderDetailPage'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import { ROLES } from '@/constants/business'
import type { Role } from '@/types'

// Các trang có trong sitemap nhưng thuộc sprint sau, tạm hiện "Coming soon".
// Làm xong trang nào thì xoá path đó khỏi đây và khai báo route thật.
const PLANNED_PATHS = [
  ROUTES.help,
  ROUTES.about,
  ROUTES.terms,
  ROUTES.privacy,
]

// Trang cần đăng nhập / đúng role, theo ma trận quyền SRS §2.7. Chưa làm trang thật thì tạm hiện "Coming soon".
// Khi làm trang thật: thay ComingSoonPage bằng trang đó, giữ nguyên nhóm bảo vệ.
const PROTECTED_GROUPS: { roles?: readonly Role[]; paths: string[] }[] = [
  // Mọi role đã đăng nhập (PROFILE.*, ORDER.VIEW/LIST, NOTIFICATION.VIEW có đủ 4 cột trong SRS)
  { paths: ['/account/*'] },
]
// Khu Seller / Admin / Support dùng StaffLayout (FE-301) bên dưới; quyền vào khu khai báo ở constants/staff.ts

// Thêm trang mới: tạo file trong pages/, thêm path vào constants/routes.ts, rồi khai báo ở đây.
export const router = createBrowserRouter([
  {
    // Landing page: header không có thanh tìm kiếm, có dải thông báo chạy chữ
    element: <LandingLayout />,
    errorElement: <RouteErrorPage />,
    children: [{ path: ROUTES.landing, element: <LandingPage /> }],
  },
  {
    element: <MainLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: ROUTES.home, element: <HomePage /> },
      { path: ROUTES.cart, element: <CartPage /> },
      { path: ROUTES.search, element: <SearchPage /> },
      { path: ROUTES.flashDeals, element: <FlashDealsPage /> },
      { path: ROUTES.product(':slug'), element: <ProductDetailPage /> },
      { path: ROUTES.auctions, element: <AuctionListPage /> },
      { path: ROUTES.auction(':id'), element: <AuctionDetailPage /> },
      { path: '/shop/:idOrSlug', element: <ShopDetailPage /> },
      ...PLANNED_PATHS.map((path) => ({ path, element: <ComingSoonPage /> })),
      // Trang thật cần đăng nhập (mọi role). Khai báo trước nhóm '/account/*' bên dưới
      {
        element: <ProtectedRoute />,
        children: [
          { path: ROUTES.sellerRegister, element: <SellerRegisterPage /> },
          { path: ROUTES.account.profile, element: <ProfilePage /> },
          { path: ROUTES.account.orders, element: <OrdersPage /> },
          { path: ROUTES.account.order(':id'), element: <OrderDetailPage /> },
          { path: ROUTES.account.auctions, element: <MyAuctionsPage /> },
          { path: ROUTES.wishlist, element: <WishlistPage /> },
          { path: ROUTES.account.notifications, element: <NotificationsPage /> },
          { path: ROUTES.account.coins, element: <CoinsPage /> },
        ],
      },
      // Trang Checkout (FE-304, FE-305): chỉ BUYER
      {
        element: <ProtectedRoute roles={[ROLES.BUYER]} />,
        children: [
          { path: ROUTES.checkout, element: <CheckoutPage /> },
          { path: ROUTES.checkoutPayment, element: <PaymentPage /> },
          { path: ROUTES.checkoutResult, element: <PaymentResultPage /> },
          { path: ROUTES.checkoutPaymentResult, element: <PaymentResultPage /> },
        ],
      },
      ...PROTECTED_GROUPS.map(({ roles, paths }) => ({
        element: <ProtectedRoute roles={roles} />,
        children: paths.map((path) => ({ path, element: <ComingSoonPage /> })),
      })),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  // ---- Khu nhân viên (FE-301): StaffLayout tự chặn role theo constants/staff.ts ----
  {
    // Seller Hub: SELLER, ADMIN. Chưa có trang tổng quan nên /seller mở Products; đơn của shop (FE-405) hiện Coming soon
    element: <StaffLayout area="seller" />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: ROUTES.sellerAuctionNew, element: <CreateAuctionPage /> },
      { path: ROUTES.sellerAuctions, element: <SellerAuctionListPage /> },
      { path: ROUTES.sellerFlashDeals, element: <SellerFlashDealsPage /> },
      { path: ROUTES.sellerFlashDeal(':campaignId'), element: <SellerFlashDealCampaignPage /> },
      { path: ROUTES.sellerProducts, element: <SellerProductsPage /> },
      { path: ROUTES.sellerProductNew, element: <SellerProductFormPage /> },
      { path: ROUTES.sellerProductEdit(':id'), element: <SellerProductFormPage /> },
      { path: ROUTES.sellerInventory, element: <SellerInventoryPage /> },
      { path: ROUTES.sellerShop, element: <SellerShopPage /> },
      { path: ROUTES.sellerOrders, element: <SellerOrdersPage /> },
      { path: ROUTES.sellerOrder(':id'), element: <SellerOrderDetailPage /> },
      { path: ROUTES.sellerMessages, element: <SellerMessagesPage /> },
      { path: ROUTES.seller, element: <SellerDashboardPage /> },
      { path: `${ROUTES.seller}/*`, element: <ComingSoonPage /> },
    ],
  },
  {
    // Admin console (FE-215, FE-216): chỉ ADMIN. Màn chưa có API (SYSTEM.CONFIG, AUDIT_LOG.VIEW...) hiện Coming soon
    element: <StaffLayout area="admin" />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: ROUTES.admin, element: <AdminDashboardPage /> },
      { path: ROUTES.adminUsers, element: <AdminUsersPage /> },
      { path: ROUTES.adminShops, element: <AdminShopsPage /> },
      { path: ROUTES.adminCategories, element: <AdminCategoriesPage /> },
      { path: ROUTES.adminAuctions, element: <AdminAuctionsPage /> },
      { path: ROUTES.adminFlashDeals, element: <AdminFlashDealsPage /> },
      { path: `${ROUTES.admin}/*`, element: <ComingSoonPage /> },
    ],
  },
  {
    // Support desk (demo 09/11): đơn toàn sàn + hoàn tiền (FE-03). Khiếu nại (FE-04b, Thảo) chưa có thì Coming soon
    element: <StaffLayout area="support" />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: ROUTES.support, element: <Navigate to={ROUTES.supportOrders} replace /> },
      { path: ROUTES.supportOrders, element: <SupportOrdersPage /> },
      { path: ROUTES.supportOrder(':code'), element: <SupportOrderDetailPage /> },
      { path: ROUTES.supportRefunds, element: <SupportRefundsPage /> },
      { path: ROUTES.supportDisputes, element: <SupportDisputesPage /> },
      { path: `${ROUTES.support}/*`, element: <ComingSoonPage /> },
    ],
  },
  {
    element: <AuthLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: ROUTES.login, element: <LoginPage /> },
      { path: ROUTES.register, element: <RegisterPage /> },
      { path: ROUTES.forgotPassword, element: <ForgotPasswordPage /> },
    ],
  },
])
