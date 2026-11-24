import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ROUTES } from '@/constants/routes'
import { Button } from '@/components/ui/button'

interface PagePlaceholderProps {
  title: string
  /** Nhãn issue, ví dụ "Issue 7" */
  issue?: string
  children?: ReactNode
}

// Khung tạm cho trang chưa làm. Người nhận issue xóa component này và dựng giao diện thật.
export default function PagePlaceholder({ title, issue, children }: PagePlaceholderProps) {
  const { t } = useTranslation()
  return (
    <section className="w-full max-w-[480px] rounded border border-dashed border-line bg-surface p-8 text-center">
      {issue && (
        <span className="inline-block rounded bg-brand-tint px-2 py-0.5 text-xs font-semibold text-action">{issue}</span>
      )}
      <h1 className="my-2 text-2xl font-bold">{title}</h1>
      <div className="mb-5 text-muted">{children}</div>
      <Button asChild variant="secondary" size="sm">
        <Link to={ROUTES.home}>{t('nav.backHome')}</Link>
      </Button>
    </section>
  )
}

// Khung căn giữa trang cho PagePlaceholder (dùng ở trang 404 và Coming soon)
export function PlaceholderPage({ children }: { children: ReactNode }) {
  return <div className="flex justify-center px-4 py-16">{children}</div>
}
