import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'
import { notificationInfo } from '@/constants/notifications'
import { cn } from '@/lib/utils'
import type { NotificationItem } from '@/types'
import { timeAgo } from '@/utils/notifications'

// Nội dung 1 thông báo (chuông trên Header và trang /account/notifications): icon theo loại, tiêu đề, nội dung,
// thời gian tương đối, chấm cam khi chưa đọc. Phần bấm / chuyển trang do nơi dùng lo.
export default function NotificationRowContent({ item, clampContent = true }: { item: NotificationItem; clampContent?: boolean }) {
  const { t } = useTranslation('account')
  const info = notificationInfo(item.type)
  return (
    <span className="flex w-full min-w-0 items-start gap-3">
      <span
        className={cn(
          'mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full',
          item.isRead ? 'bg-canvas text-muted' : 'bg-brand-tint text-action',
        )}
        aria-hidden="true"
      >
        <Icon name={info.icon} className="text-[20px]" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn('text-sm text-ink', item.isRead ? 'font-medium' : 'font-semibold')}>{item.title}</span>
        <span className={cn('text-xs break-words text-muted', clampContent && 'line-clamp-2')}>{item.content}</span>
        <span className="text-[11px] text-muted">
          <time dateTime={item.createdAt}>{timeAgo(item.createdAt)}</time>
        </span>
      </span>
      {!item.isRead && (
        <span className="mt-1.5 size-2 shrink-0 rounded-full bg-action" role="img" aria-label={t('notifications.unreadDot')} />
      )}
    </span>
  )
}
