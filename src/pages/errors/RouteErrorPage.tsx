import { useEffect } from 'react'
import { useRouteError } from 'react-router'
import PagePlaceholder, { PlaceholderPage } from '@/components/common/PagePlaceholder'
import { Button } from '@/components/ui/button'

// Trang hiện khi một trang bị lỗi lúc chạy (thay màn hình mặc định của React Router, vốn in cả stack trace).
// Không hiện chi tiết lỗi cho người dùng; lỗi gốc chỉ in ra console khi chạy dev.
export default function RouteErrorPage() {
  const error = useRouteError()

  useEffect(() => {
    if (import.meta.env.DEV) console.error('[route error]', error)
  }, [error])

  return (
    <PlaceholderPage>
      <PagePlaceholder title="Something went wrong">
        <p>This page could not be displayed. Please reload the page or go back to the home page.</p>
        <Button size="sm" className="mt-4" type="button" onClick={() => window.location.reload()}>
          Reload page
        </Button>
      </PagePlaceholder>
    </PlaceholderPage>
  )
}
