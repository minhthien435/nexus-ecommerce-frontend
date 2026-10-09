import { useCountdown } from '@/hooks/useCountdown'
import { formatCountdown, formatCountdownShort } from '@/utils/format'
import './CountdownChip.css'

// Chip vàng đếm ngược. short: "08m 42s" cho thẻ nhỏ, mặc định "00:08:42".
// Theo design.md: chỉ đổi số, không có hiệu ứng chuyển động.
export default function CountdownChip({ endTime, short = false, className = '' }) {
  const remaining = useCountdown(endTime)
  const ended = remaining === 0
  return (
    <span className={`countdown-chip${ended ? ' countdown-chip--ended' : ''} ${className}`}>
      {ended ? 'Ended' : short ? formatCountdownShort(remaining) : formatCountdown(remaining)}
    </span>
  )
}
