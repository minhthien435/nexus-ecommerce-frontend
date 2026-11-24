import { useTranslation } from 'react-i18next'
import { useCountdown } from '@/hooks/useCountdown'
import { cn } from '@/lib/utils'
import { formatCountdown, formatCountdownShort } from '@/utils/format'

const SIZES = {
  sm: 'px-2 py-0.5 text-xs',
  md: 'px-2 py-0.5 text-[13px]',
  lg: 'px-2 py-[3px] text-[15px]',
}

// Chip vàng đếm ngược. short: "08m 42s" cho thẻ nhỏ, mặc định "00:08:42".
// Theo design.md: chỉ đổi số, không có hiệu ứng chuyển động.
interface CountdownChipProps {
  /** ISO time kết thúc */
  endTime: string | null | undefined
  /** Dạng ngắn "08m 42s" cho thẻ nhỏ */
  short?: boolean
  size?: keyof typeof SIZES
  className?: string
  /** Chữ khi đếm về 0 (mặc định "Ended"; đếm tới giờ mở phiên thì dùng chữ khác) */
  endedLabel?: string
}

export default function CountdownChip({ endTime, short = false, size = 'md', className, endedLabel }: CountdownChipProps) {
  const { t } = useTranslation('auction')
  const remaining = useCountdown(endTime)
  const ended = remaining === 0
  return (
    <span
      className={cn(
        'inline-block rounded font-bold whitespace-nowrap tabular-nums',
        SIZES[size],
        ended ? 'bg-line text-ink' : 'bg-amber text-amber-ink',
        className,
      )}
    >
      {ended ? (endedLabel ?? t('countdown.ended')) : short ? formatCountdownShort(remaining) : formatCountdown(remaining)}
    </span>
  )
}
