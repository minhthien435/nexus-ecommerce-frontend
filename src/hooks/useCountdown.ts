import { useEffect, useState } from 'react'
import { secondsUntil } from '@/utils/format'

// Số giây còn lại tới endTime, cập nhật mỗi giây. Hết giờ trả về 0.
// endTime: chuỗi ISO hoặc mốc thời gian dạng số (ms)
export function useCountdown(endTime: string | number | null | undefined) {
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    if (!endTime) return undefined
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [endTime])

  return endTime ? secondsUntil(endTime, now) : 0
}
