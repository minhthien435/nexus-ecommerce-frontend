import { Outlet } from 'react-router'
import Logo from '@/components/common/Logo'
import './AuthLayout.css'

// Khung cho Login / Register / Forgot password: chỉ có logo, không có header đầy đủ.
// Người làm Issue 1, 3, 4 có thể đổi sang bố cục chia đôi như bản Stitch.
export default function AuthLayout() {
  return (
    <div className="auth-layout">
      <header className="auth-layout__header">
        <div className="container">
          <Logo />
        </div>
      </header>
      <main className="auth-layout__main">
        <Outlet />
      </main>
    </div>
  )
}
