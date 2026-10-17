import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import { cn } from '@/lib/utils'

// Nút của dự án (shadcn/ui), chỉnh theo DESIGN.md: bo góc 4px, cao 40px, chữ đậm, màu action cho nút chính.
// Dùng cho thẻ khác (Link, a): <Button asChild variant="secondary"><Link to="/home">Home</Link></Button>
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded border border-transparent text-sm font-semibold whitespace-nowrap transition-colors duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:not-disabled:bg-action-hover',
        secondary: 'border-line bg-surface text-ink hover:not-disabled:border-action hover:not-disabled:text-action',
        // Nền trắng chữ cam, đặt trên mảng màu cam (banner, carousel)
        white: 'bg-white text-action hover:not-disabled:bg-brand-tint',
        // Viền trắng chữ trắng, đặt trên nền màu
        'outline-white': 'border-white text-white hover:not-disabled:bg-white/10',
        destructive: 'bg-destructive text-destructive-foreground hover:not-disabled:bg-destructive/90',
        ghost: 'hover:not-disabled:bg-accent hover:not-disabled:text-accent-foreground',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-5',
        sm: 'h-8 px-3 text-[13px]',
        lg: 'h-11 px-6 text-[15px]',
        icon: 'size-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : 'button'

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button }
