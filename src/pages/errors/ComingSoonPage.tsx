import PagePlaceholder, { PlaceholderPage } from '@/components/common/PagePlaceholder'

// Trang tạm cho những đường dẫn đã có trong sitemap nhưng thuộc sprint sau
// (sản phẩm, đấu giá, giỏ hàng, tài khoản...). Làm trang thật thì thay route trong app/router.tsx.
export default function ComingSoonPage() {
  return (
    <PlaceholderPage>
      <PagePlaceholder title="Coming soon">
        <p>The website into maintaining! Sorry for bother.</p>
      </PagePlaceholder>
    </PlaceholderPage>
  )
}
