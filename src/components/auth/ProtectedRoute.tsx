import { useEffect, type ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router'
import PagePlaceholder, { PlaceholderPage } from '@/components/common/PagePlaceholder'
import { useAuth } from '@/hooks/useAuth'
import { useAuthModal } from '@/hooks/useAuthModal'
import ForbiddenPage from '@/pages/errors/ForbiddenPage'
import type { Role } from '@/types'

interface ProtectedRouteProps {
  /** Chỉ cho các role này vào (người dùng chỉ cần có MỘT trong số đó). Bỏ trống = chỉ cần đăng nhập. */
  roles?: readonly Role[]
  /** Không truyền thì render <Outlet /> (dùng làm layout route trong router). */
  children?: ReactNode
}

// Chặn trang theo đăng nhập và theo role (SRS §2.7):
//  - đang khôi phục phiên  -> chờ, KHÔNG chuyển hướng (tránh đá người đã đăng nhập ra khi F5)
//  - khách                 -> mở popup đăng nhập; đăng nhập xong ở lại đúng trang này
//  - sai role              -> trang 403
// FE chỉ để trải nghiệm tốt hơn; BE vẫn kiểm tra quyền ở từng API.
export default function ProtectedRoute({ roles, children }: ProtectedRouteProps) {
  const { status, user } = useAuth()
  const { openModal } = useAuthModal()
  const location = useLocation()

  // Mở popup khi truy cập trang này dưới tư cách khách
  useEffect(() => {
    if (status === 'guest') {
      openModal('login', { redirectTo: location.pathname + location.search })
    }
  }, [status, location.pathname, location.search, openModal])

  if (status === 'loading') {
    return (
      <div className="my-12 text-center text-text-secondary">
        <p>Checking session...</p>
      </div>
    )
  }

  if (status === 'guest') {
    // Hiện khi người dùng đóng popup mà chưa đăng nhập
    return (
      <PlaceholderPage>
        <PagePlaceholder title="Login required">
          <p>You need to log in to view this page.</p>
          <button
            type="button"
            className="btn btn-primary btn-sm mt-4 cursor-pointer"
            onClick={() => openModal('login', { redirectTo: location.pathname + location.search })}
          >
            Log in
          </button>
        </PagePlaceholder>
      </PlaceholderPage>
    )
  }

  if (roles && !roles.some((role) => user?.roles?.includes(role))) {
    return <ForbiddenPage />
  }

  return <>{children ?? <Outlet />}</>
}
