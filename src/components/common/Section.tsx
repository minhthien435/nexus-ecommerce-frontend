import { useTranslation } from 'react-i18next'
import { useContext, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { isComingSoon, toApiError } from '@/api'
import { cn } from '@/lib/utils'
import Icon from './Icon'
import { SectionLayoutContext } from './sectionLayout'
import { Button } from '@/components/ui/button'

interface SectionProps {
  /** id của section, dùng cho link #id và aria-labelledby */
  id?: string
  title: ReactNode
  /** Tên icon Material Symbols trước tiêu đề */
  icon?: string
  iconClassName?: string
  /** Nhãn cạnh tiêu đề, ví dụ <Badge>LIVE NOW</Badge> */
  badge?: ReactNode
  /** Phần phụ cạnh tiêu đề, ví dụ đồng hồ, tab */
  aside?: ReactNode
  /** Góc phải tiêu đề, thường là <SectionLink> */
  action?: ReactNode
  children: ReactNode
  className?: string
}

// Khung chung cho mỗi section của trang: tiêu đề, phần phụ bên cạnh tiêu đề, link "View all".
// scroll-mt: bấm link #auctions, #products... thì section không bị header sticky che mất.
export default function Section({
  id,
  title,
  icon,
  iconClassName,
  badge,
  aside,
  action,
  children,
  className,
}: SectionProps) {
  const titleId = id ? `${id}-title` : undefined
  // Nằm trong cột của Home (cạnh thanh bên) thì khung đã có sẵn, không bọc page-container nữa
  const inColumn = useContext(SectionLayoutContext) === 'column'
  return (
    <section id={id} className={cn('scroll-mt-[88px] pt-6 sm:pt-8', className)} aria-labelledby={titleId}>
      <div className={inColumn ? undefined : 'page-container'}>
        <header className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex max-w-full min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
            {icon && <Icon name={icon} className={cn('text-action', iconClassName)} />}
            <h2 id={titleId} className="m-0 text-xl font-bold">
              {title}
            </h2>
            {badge}
            {aside}
          </div>
          {action}
        </header>
        {children}
      </div>
    </section>
  )
}

// Link "View all" ở góc phải tiêu đề section
export function SectionLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-[13px] font-semibold text-action hover:underline">
      {children}
      <Icon name="arrow_forward" />
    </Link>
  )
}

// Lưới thẻ sản phẩm / đấu giá. columns=5: 5 cột desktop; columns=4: 4 cột.
// Tablet 4 cột, mobile 2 cột. Hàng cuối chưa đủ thẻ thì ẩn bớt (không áp dụng cho hàng đầu tiên)
// để lưới không bị lẻ ô.
const GRID_COLUMNS = {
  5: 'lg:grid-cols-5',
  4: 'lg:grid-cols-4',
}
interface CardGridProps extends ComponentPropsWithoutRef<'div'> {
  columns?: keyof typeof GRID_COLUMNS
}
export function CardGrid({ columns = 5, className, children, ...props }: CardGridProps) {
  // Trong cột hẹp (cạnh thanh bên của Home) tối đa 4 cột
  const inColumn = useContext(SectionLayoutContext) === 'column'
  return (
    <div
      className={cn(
        'grid grid-cols-2 gap-2 sm:grid-cols-4',
        GRID_COLUMNS[inColumn ? 4 : columns],
        // Lưới 4 cột (tablet, hoặc cả desktop khi nằm trong cột): ẩn hàng cuối chưa đủ 4 thẻ
        inColumn
          ? 'sm:[&>:nth-child(4n+5):nth-last-child(-n+3)]:hidden sm:[&>:nth-child(4n+5):nth-last-child(-n+3)~*]:hidden'
          : 'sm:max-lg:[&>:nth-child(4n+5):nth-last-child(-n+3)]:hidden sm:max-lg:[&>:nth-child(4n+5):nth-last-child(-n+3)~*]:hidden',
        'max-sm:[&>:nth-child(2n+3):last-child]:hidden',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}

const STATE_BOX = 'flex flex-col items-center gap-2 rounded border border-dashed border-line bg-surface px-4 py-10 text-center text-muted'

// Thông báo lỗi kèm nút thử lại, dùng khi gọi API thất bại
// Backend chưa làm API cho mục này thì hiện "Coming soon" thay vì báo lỗi
export function SectionError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation()
  if (isComingSoon(error)) {
    return (
      <div className={STATE_BOX}>
        <Icon name="schedule" className="text-[32px] text-action" />
        <p className="m-0 font-semibold text-ink">{t('state.comingSoonTitle')}</p>
        <p className="m-0">{t('state.comingSoonText')}</p>
      </div>
    )
  }
  const message = error ? toApiError(error).message : null
  return (
    <div className={STATE_BOX} role="alert">
      <Icon name="error" className="text-[32px] text-danger" />
      <p className="m-0">{message || t('state.loadFailed')}</p>
      <Button variant="secondary" size="sm" type="button" onClick={onRetry}>
        {t('actions.retry')}
      </Button>
    </div>
  )
}

// Trạng thái không có dữ liệu (SRS: hiển thị "No Data" thay vì danh sách trống)
export function SectionEmpty({ icon = 'inventory_2', message }: { icon?: string; message?: string }) {
  const { t } = useTranslation()
  return (
    <div className={STATE_BOX}>
      <Icon name={icon} className="text-[32px]" />
      <p className="m-0">{message ?? t('state.noData')}</p>
    </div>
  )
}
