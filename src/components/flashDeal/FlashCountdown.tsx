import { useCountdown } from '@/hooks/useCountdown'
import { cn } from '@/lib/utils'
import { splitClock } from '@/utils/flashDeal'

interface FlashCountdownProps {
  /** Mốc đếm tới (ISO) */
  to: string
  /** Đọc cho trình đọc màn hình, ví dụ "Flash sale ends in" */
  label: string
  /** dark: ô đen chữ trắng (nền sáng); light: ô trắng chữ đỏ (trên dải Flash đỏ) */
  tone?: 'dark' | 'light'
  className?: string
}

// Đồng hồ Flash Sale 3 ô giờ / phút / giây, dùng ở Home, /flash-deals và chi tiết sản phẩm
export default function FlashCountdown({ to, label, tone = 'dark', className }: FlashCountdownProps) {
  const parts = splitClock(useCountdown(to))
  return (
    <span className={cn('inline-flex items-center gap-1', className)} role="timer" aria-label={`${label} ${parts.map((p) => String(p).padStart(2, '0')).join(':')}`}>
      {parts.map((value, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={cn(
            'min-w-7 rounded px-1 py-0.5 text-center text-[13px] font-bold tabular-nums',
            tone === 'dark' ? 'bg-ink text-white' : 'bg-white text-price',
          )}
        >
          {String(value).padStart(2, '0')}
        </span>
      ))}
    </span>
  )
}
