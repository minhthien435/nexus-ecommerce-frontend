import * as React from 'react'
import { cn } from '@/lib/utils'

// Empty của shadcn/ui, chỉnh theo mẫu Empty State trong Stitch (nexus_ui_component_sheet_token_reference).
// Trang nên dùng bản gọn hơn: components/common/EmptyState.tsx
function Empty({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="empty"
      className={cn('flex flex-col items-center justify-center rounded border border-line bg-surface p-8 text-center', className)}
      {...props}
    />
  )
}

function EmptyMedia({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="empty-media"
      className={cn('mb-3 flex size-14 items-center justify-center rounded-full border border-line bg-canvas text-muted', className)}
      {...props}
    />
  )
}

function EmptyTitle({ className, ...props }: React.ComponentProps<'h3'>) {
  return <h3 data-slot="empty-title" className={cn('m-0 text-lg font-semibold text-ink', className)} {...props} />
}

function EmptyDescription({ className, ...props }: React.ComponentProps<'p'>) {
  return <p data-slot="empty-description" className={cn('m-0 mt-1 max-w-sm text-sm text-muted', className)} {...props} />
}

function EmptyContent({ className, ...props }: React.ComponentProps<'div'>) {
  return <div data-slot="empty-content" className={cn('mt-4 flex flex-wrap items-center justify-center gap-2', className)} {...props} />
}

export { Empty, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent }
