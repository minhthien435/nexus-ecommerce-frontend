import { useLocation } from 'react-router'
import PagePlaceholder, { PlaceholderPage } from '@/components/common/PagePlaceholder'

// Trang tạm cho những đường dẫn đã có trong sitemap nhưng thuộc sprint sau
// (sản phẩm, đấu giá, giỏ hàng, tài khoản...). Làm trang thật thì thay route trong app/router.jsx.
export default function ComingSoonPage() {
  const { pathname } = useLocation()
  return (
    <PlaceholderPage>
      <PagePlaceholder title="Coming soon">
        <p>
          The page <code className="rounded bg-canvas px-1.5 py-px text-[13px]">{pathname}</code> is planned for a
          later sprint.
        </p>
      </PagePlaceholder>
    </PlaceholderPage>
  )
}
