import { Link } from 'react-router'
import PagePlaceholder from '@/components/common/PagePlaceholder'
import { ROUTES } from '@/constants/routes'

// Issue 3: Đăng nhập. Dùng login() từ useAuth() (đã gọi authApi.login + getMe),
// bắt ApiError để hiện lỗi: 401 UNAUTHORIZED, 401 ACCOUNT_TEMPORARILY_LOCKED, 403 FORBIDDEN.
// Đăng nhập xong: nếu có location.state.from (bị chuyển tới đây khi bấm Place bid) thì quay lại trang đó,
// không thì về ROUTES.home. Tài khoản demo: xem src/api/mock/README.md
export default function LoginPage() {
  return (
    <PagePlaceholder title="Log in" issue="Issue 3">
      <p>Form đăng nhập sẽ được dựng ở đây.</p>
      <p>
        <Link to={ROUTES.forgotPassword}>Forgot password?</Link> · <Link to={ROUTES.register}>Register</Link>
      </p>
    </PagePlaceholder>
  )
}
