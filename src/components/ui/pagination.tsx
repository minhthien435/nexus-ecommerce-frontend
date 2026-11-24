import { useTranslation } from 'react-i18next'
import * as React from 'react'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// Pagination của shadcn/ui, đổi sang nút bấm (onClick) thay vì link và màu theo DESIGN.md.
// Trang nên dùng bản nhận meta của API: components/common/Pagination.tsx
function Pagination({ className, ...props }: React.ComponentProps<'nav'>) {
  const { t } = useTranslation()
  return <nav aria-label={t('pagination.label')} data-slot="pagination" className={cn('flex justify-center', className)} {...props} />
}

function PaginationContent({ className, ...props }: React.ComponentProps<'ul'>) {
  return <ul data-slot="pagination-content" className={cn('m-0 flex list-none items-center gap-1 p-0', className)} {...props} />
}

function PaginationItem(props: React.ComponentProps<'li'>) {
  return <li data-slot="pagination-item" {...props} />
}

interface PaginationButtonProps extends React.ComponentProps<'button'> {
  isActive?: boolean
}

function PaginationButton({ isActive, className, ...props }: PaginationButtonProps) {
  return (
    <Button
      type="button"
      aria-current={isActive ? 'page' : undefined}
      data-slot="pagination-button"
      data-active={isActive}
      variant={isActive ? 'default' : 'secondary'}
      size="sm"
      className={cn('min-w-8 px-2 tabular-nums', isActive && 'pointer-events-none', className)}
      {...props}
    />
  )
}

function PaginationPrevious({ className, ...props }: React.ComponentProps<'button'>) {
  const { t } = useTranslation()
  return (
    <PaginationButton aria-label={t('pagination.goPrevious')} className={cn('gap-1 px-2.5', className)} {...props}>
      <Icon name="chevron_left" className="text-[18px]" />
      <span className="max-sm:sr-only">{t('pagination.previous')}</span>
    </PaginationButton>
  )
}

function PaginationNext({ className, ...props }: React.ComponentProps<'button'>) {
  const { t } = useTranslation()
  return (
    <PaginationButton aria-label={t('pagination.goNext')} className={cn('gap-1 px-2.5', className)} {...props}>
      <span className="max-sm:sr-only">{t('pagination.next')}</span>
      <Icon name="chevron_right" className="text-[18px]" />
    </PaginationButton>
  )
}

function PaginationEllipsis({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span aria-hidden data-slot="pagination-ellipsis" className={cn('flex size-8 items-center justify-center text-muted', className)} {...props}>
      …
    </span>
  )
}

export { Pagination, PaginationContent, PaginationItem, PaginationButton, PaginationPrevious, PaginationNext, PaginationEllipsis }
