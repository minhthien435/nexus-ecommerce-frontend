import * as React from 'react'
import { cn } from '@/lib/utils'

// Input của shadcn/ui, chỉnh theo DESIGN.md: viền 1px màu line, bo góc 4px, focus viền cam
function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-9 w-full min-w-0 rounded border border-input bg-surface px-3 text-sm text-ink transition-colors font-sans outline-none placeholder:text-muted focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
