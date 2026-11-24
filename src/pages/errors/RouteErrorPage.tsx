import { useTranslation } from 'react-i18next'
import { useEffect } from 'react'
import { useRouteError } from 'react-router'
import PagePlaceholder, { PlaceholderPage } from '@/components/common/PagePlaceholder'
import { Button } from '@/components/ui/button'

// Trang hiện khi một trang bị lỗi lúc chạy (thay màn hình mặc định của React Router, vốn in cả stack trace).
// Không hiện chi tiết lỗi cho người dùng; lỗi gốc chỉ in ra console khi chạy dev.
export default function RouteErrorPage() {
  const { t } = useTranslation()
  const error = useRouteError()

  useEffect(() => {
    if (import.meta.env.DEV) console.error('[route error]', error)
  }, [error])

  return (
    <PlaceholderPage>
      <PagePlaceholder title={t('pages.error.title')}>
        <p>{t('pages.error.text')}</p>
        <Button size="sm" className="mt-4" type="button" onClick={() => window.location.reload()}>
          {t('pages.error.reload')}
        </Button>
      </PagePlaceholder>
    </PlaceholderPage>
  )
}
