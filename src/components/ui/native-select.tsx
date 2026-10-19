import * as React from 'react'
import Icon from '@/components/common/Icon'
import { cn } from '@/lib/utils'

// Native Select của shadcn/ui: <select> gốc của trình duyệt (dễ dùng trên điện thoại), cùng kiểu với Input
function NativeSelect({ className, children, ...props }: React.ComponentProps<'select'>) {
  return (
    <div className="relative">
      <select
        data-slot="native-select"
        className={cn(
          'h-9 w-full min-w-0 cursor-pointer appearance-none rounded border border-input bg-surface pr-8 pl-3 font-sans text-sm text-ink outline-none focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <Icon name="expand_more" className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[18px] text-muted" />
    </div>
  )
}

export { NativeSelect }
