import type { ReactNode } from 'react'
import Icon from '@/components/common/Icon'
import { Empty, EmptyContent, EmptyDescription, EmptyMedia, EmptyTitle } from '@/components/ui/empty'

interface EmptyStateProps {
  /** Tên icon Material Symbols, nhớ có trong icon_names của index.html */
  icon?: string
  title: string
  description?: ReactNode
  /** Nút / link gợi ý bước tiếp theo, ví dụ <Button>Clear filters</Button> */
  action?: ReactNode
  className?: string
}

// Trạng thái không có dữ liệu cho cả trang hoặc một khối lớn (danh sách tìm kiếm, đơn hàng, phiên đấu giá...).
// Mục nhỏ trong Home dùng SectionEmpty (common/Section.tsx).
export default function EmptyState({ icon = 'inventory_2', title, description, action, className }: EmptyStateProps) {
  return (
    <Empty className={className}>
      <EmptyMedia>
        <Icon name={icon} />
      </EmptyMedia>
      <EmptyTitle>{title}</EmptyTitle>
      {description && <EmptyDescription>{description}</EmptyDescription>}
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  )
}
