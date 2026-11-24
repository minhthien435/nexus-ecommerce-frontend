import { useTranslation } from 'react-i18next'
import PagePlaceholder, { PlaceholderPage } from '@/components/common/PagePlaceholder'

export default function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <PlaceholderPage>
      <PagePlaceholder title={t('pages.notFound.title')}>
        <p>{t('pages.notFound.text')}</p>
      </PagePlaceholder>
    </PlaceholderPage>
  )
}
