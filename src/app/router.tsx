import { createBrowserRouter } from 'react-router'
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

// Các trang có trong sitemap nhưng thuộc sprint sau, tạm hiện "Coming soon".
// Làm xong trang nào thì xoá path đó khỏi đây và khai báo route thật.
const PLANNED_PATHS = [
  ROUTES.search,
  ROUTES.product(':slug'),
  ROUTES.auctions,
  ROUTES.auction(':id'),
  ROUTES.cart,
  ROUTES.checkout,
  ROUTES.shop(':id'),
  '/account/*',
  `${ROUTES.seller}/*`,
  `${ROUTES.admin}/*`,
  `${ROUTES.support}/*`,
  ROUTES.help,
  ROUTES.about,
  ROUTES.terms,
  ROUTES.privacy,
]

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
      ...PLANNED_PATHS.map((path) => ({ path, element: <ComingSoonPage /> })),
      { path: '*', element: <NotFoundPage /> },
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
