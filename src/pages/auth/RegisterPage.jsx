import { Link } from 'react-router'
import PagePlaceholder from '@/components/common/PagePlaceholder'
import { ROUTES } from '@/constants/routes'

// Issue 1: Đăng ký. Gọi authApi.register(values), validate trước bằng validateRegister()
// trong utils/validators.js. Lỗi 409 trả về e.fieldErrors để gắn vào từng ô.
// Chú ý: cần chốt với BE các field CCCD, giới tính, địa chỉ, ngày sinh.
export default function RegisterPage() {
  return (
    <PagePlaceholder title="Create your account" issue="Issue 1">
      <p>Form đăng ký sẽ được dựng ở đây.</p>
      <p>
        Already have an account? <Link to={ROUTES.login}>Log in</Link>
      </p>
    </PagePlaceholder>
  )
}
