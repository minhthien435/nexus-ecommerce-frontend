import { useTranslation } from 'react-i18next'
import PagePlaceholder, { PlaceholderPage } from '@/components/common/PagePlaceholder'

// Trang tạm cho những đường dẫn đã có trong sitemap nhưng thuộc sprint sau
// (sản phẩm, đấu giá, giỏ hàng, tài khoản...). Làm trang thật thì thay route trong app/router.tsx.
export default function ComingSoonPage() {
  const { t } = useTranslation()
  return (
    <PlaceholderPage>
      <PagePlaceholder title={t('pages.comingSoon.title')}>
        <p>{t('pages.comingSoon.text')}</p>
      </PagePlaceholder>
    </PlaceholderPage>
  )
}
