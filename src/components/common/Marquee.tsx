import { useTranslation } from 'react-i18next'
import { useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import Icon from './Icon'

interface MarqueeProps {
  /** Tên vùng cho trình đọc màn hình, cũng dùng cho nhãn nút tạm dừng */
  label: string
  children: ReactNode
  /** Số giây chạy hết một vòng */
  duration?: number
  className?: string
  buttonClassName?: string
}

// Dải nội dung chạy ngang liên tục (thông báo, lượt đặt giá...).
// Nội dung được nhân đôi để chạy lặp liền mạch; bản sao ẩn với trình đọc màn hình.
// Dừng khi rê chuột hoặc bấm nút tạm dừng (WCAG 2.2.2: nội dung tự chạy phải dừng được).
// Người dùng bật "giảm chuyển động" thì dải đứng yên (xem addBase trong tailwind.config.ts).
export default function Marquee({ label, children, duration = 40, className, buttonClassName }: MarqueeProps) {
  const { t } = useTranslation()
  const [paused, setPaused] = useState(false)

  return (
    <div role="region" aria-label={label} className={cn('group relative flex items-center overflow-hidden', className)}>
      <div
        className={cn(
          'flex w-max shrink-0 animate-marquee group-hover:[animation-play-state:paused]',
          paused && '[animation-play-state:paused]',
        )}
        style={{ animationDuration: `${duration}s` }}
      >
        <div className="flex shrink-0 items-center">{children}</div>
        <div className="flex shrink-0 items-center" aria-hidden="true">
          {children}
        </div>
      </div>
      <button
        type="button"
        onClick={() => setPaused((value) => !value)}
        aria-label={paused ? t('marquee.play', { label }) : t('marquee.pause', { label })}
        className={cn('absolute right-0 grid h-full w-8 shrink-0 place-items-center border-0', buttonClassName)}
      >
        <Icon name={paused ? 'play_arrow' : 'pause'} className="text-[16px]" />
      </button>
    </div>
  )
}
