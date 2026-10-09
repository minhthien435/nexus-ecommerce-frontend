import { Link } from 'react-router'
import PagePlaceholder from '@/components/common/PagePlaceholder'
import { ROUTES } from '@/constants/routes'

// Issue 4: Quên mật khẩu, 3 bước:
// 1. authApi.forgotPassword({ email })            -> mock trả devOtp để test
// 2. authApi.verifyResetOtp({ email, otp })      -> { resetToken }
// 3. authApi.resetPassword({ resetToken, newPassword, confirmPassword })
// BE chưa thiết kế API này, endpoint đề xuất nằm trong api/endpoints.js.
export default function ForgotPasswordPage() {
  return (
    <PagePlaceholder title="Forgot password" issue="Issue 4">
      <p>Luồng quên mật khẩu sẽ được dựng ở đây.</p>
      <p>
        <Link to={ROUTES.login}>Back to log in</Link>
      </p>
    </PagePlaceholder>
  )
}
