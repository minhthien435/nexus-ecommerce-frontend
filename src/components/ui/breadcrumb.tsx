import { useTranslation } from 'react-i18next'
import * as React from 'react'
import { Slot } from 'radix-ui'
import Icon from '@/components/common/Icon'
import { cn } from '@/lib/utils'

// Breadcrumb của shadcn/ui, đổi icon sang Material Symbols và màu theo DESIGN.md.
// Trang nên dùng bản gọn hơn: components/common/Breadcrumb.tsx
function Breadcrumb({ ...props }: React.ComponentProps<'nav'>) {
  const { t } = useTranslation()
  return <nav aria-label={t('breadcrumb')} data-slot="breadcrumb" {...props} />
}

function BreadcrumbList({ className, ...props }: React.ComponentProps<'ol'>) {
  return (
    <ol
      data-slot="breadcrumb-list"
      className={cn('m-0 flex list-none flex-wrap items-center gap-1 p-0 text-xs break-words text-muted', className)}
      {...props}
    />
  )
}

function BreadcrumbItem({ className, ...props }: React.ComponentProps<'li'>) {
  return <li data-slot="breadcrumb-item" className={cn('inline-flex min-w-0 items-center gap-1', className)} {...props} />
}

function BreadcrumbLink({ asChild, className, ...props }: React.ComponentProps<'a'> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : 'a'
  return <Comp data-slot="breadcrumb-link" className={cn('transition-colors hover:text-action', className)} {...props} />
}

function BreadcrumbPage({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="breadcrumb-page"
      role="link"
      aria-disabled="true"
      aria-current="page"
      className={cn('truncate font-medium text-ink', className)}
      {...props}
    />
  )
}

function BreadcrumbSeparator({ children, className, ...props }: React.ComponentProps<'li'>) {
  return (
    <li data-slot="breadcrumb-separator" role="presentation" aria-hidden="true" className={cn('inline-flex', className)} {...props}>
      {children ?? <Icon name="chevron_right" className="text-[14px]" />}
    </li>
  )
}

export { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator }
