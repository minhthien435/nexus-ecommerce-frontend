import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { Tone } from '@/utils/adminAuctions'

const TONE_PILL: Record<Tone, string> = {
  ok: 'border-success/30 bg-success/10 text-success',
  warn: 'border-amber/40 bg-amber/10 text-amber-on-white',
  bad: 'border-danger/30 bg-danger/10 text-danger',
  muted: 'border-line bg-canvas text-muted',
}

// Nhãn tròn theo mức độ (đạt / cần chú ý / xấu / trung tính) dùng ở Admin Auction Monitor
export default function TonePill({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap', TONE_PILL[tone], className)}>
      {children}
    </span>
  )
}
