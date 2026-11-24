import { useTranslation } from 'react-i18next'
import PagePlaceholder, { PlaceholderPage } from '@/components/common/PagePlaceholder'

export default function ForbiddenPage() {
  const { t } = useTranslation()
  return (
    <PlaceholderPage>
      <PagePlaceholder title={t('pages.forbidden.title')}>
        <p>{t('pages.forbidden.text')}</p>
      </PagePlaceholder>
    </PlaceholderPage>
  )
}
