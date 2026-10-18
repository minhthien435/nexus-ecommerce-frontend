import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const VARIANTS = {
  live: 'bg-danger text-white',
  new: 'bg-success text-white',
  soft: 'bg-brand-tint text-action',
}

interface BadgeProps {
  variant?: keyof typeof VARIANTS
  className?: string
  children: ReactNode
}

// Nhãn nhỏ: LIVE NOW, NEW, JUST IN, Gold Merchant...
export default function Badge({ variant = 'soft', className, children }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold tracking-[0.02em]',
        VARIANTS[variant],
        className,
      )}
    >
      {children}
    </span>
  )
}
