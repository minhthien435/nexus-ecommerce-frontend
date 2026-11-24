import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import Icon from '@/components/common/Icon'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ROUTES } from '@/constants/routes'
import { useNotifications } from '@/hooks/useNotifications'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { NotificationItem } from '@/types'
import { toAppPath } from '@/utils/notifications'
import NotificationRowContent from './NotificationRowContent'

const SHOWN = 8

// Chuông thông báo (N2): badge số chưa đọc, bấm mở 8 tin mới nhất. Bấm 1 tin: đánh dấu đã đọc rồi mở trang của tin.
// Đóng bằng Esc / bấm ra ngoài (Radix). Dùng ở Header mua sắm và thanh trên của khu nhân viên.
interface NotificationBellProps {
  className?: string
  /** Hướng mở danh sách: 'top' khi chuông nằm cuối menu trái của khu nhân viên */
  side?: 'top' | 'bottom' | 'right'
  align?: 'start' | 'end'
}

export default function NotificationBell({ className, side = 'bottom', align = 'end' }: NotificationBellProps) {
  const { enabled, recent, unreadCount, loading, loadError, refresh, markAsRead, markAllAsRead } = useNotifications()
  const { t } = useTranslation('account')
  const navigate = useNavigate()
  const { showToast } = useToast()
  if (!enabled) return null

  const badge = unreadCount > 99 ? '99+' : String(unreadCount)
  const items = recent.slice(0, SHOWN)

  const openItem = (item: NotificationItem) => {
    void markAsRead(item)
    const path = toAppPath(item.actionUrl)
    if (path) navigate(path)
  }
  const readAll = async () => {
    if (!(await markAllAsRead()))
      showToast({ type: 'error', title: t('notifications.updateFailed'), message: t('tryLater', { ns: 'common' }) })
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        aria-label={unreadCount > 0 ? t('notifications.bellUnread', { count: unreadCount }) : t('notifications.bellLabel')}
        className={cn(
          'relative inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-ink outline-none transition-colors duration-200 hover:text-action focus-visible:ring-2 focus-visible:ring-action/40 data-[state=open]:text-action',
          className,
        )}
      >
        <Icon name="notifications" className="text-[24px]" />
        {unreadCount > 0 && (
          <span
            className="absolute -top-0.5 -right-1 min-w-[18px] rounded bg-danger px-1 text-center text-[11px] leading-[18px] font-bold text-white tabular-nums"
            aria-hidden="true"
          >
            {badge}
          </span>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent side={side} align={align} className="flex w-[360px] max-w-[calc(100vw-24px)] flex-col p-0">
        <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
          <p className="m-0 text-sm font-semibold text-ink">{t('notifications.title')}</p>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void readAll()}
              className="cursor-pointer border-0 bg-transparent p-0 text-xs font-semibold text-action hover:underline"
            >
              {t('notifications.markAllRead')}
            </button>
          )}
        </div>

        <div className="max-h-[420px] overflow-y-auto py-1">
          {loading ? (
            <div className="flex flex-col gap-2 p-3" aria-busy="true">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="skeleton h-14" />
              ))}
            </div>
          ) : loadError && items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
              <Icon name="cloud_off" className="text-[32px] text-muted" />
              <p className="m-0 text-sm text-ink">{t('notifications.loadFailed')}</p>
              <button
                type="button"
                onClick={refresh}
                className="cursor-pointer border-0 bg-transparent p-0 text-xs font-semibold text-action hover:underline"
              >
                {t('actions.retry', { ns: 'common' })}
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
              <Icon name="notifications" className="text-[32px] text-muted" />
              <p className="m-0 text-sm text-ink">{t('notifications.caughtUp')}</p>
              <p className="m-0 text-xs text-muted">{t('notifications.emptyText')}</p>
            </div>
          ) : (
            items.map((item) => (
              <DropdownMenuItem
                key={item.id}
                onSelect={() => openItem(item)}
                className={cn('mx-1 items-start rounded px-2 py-2.5', !item.isRead && 'bg-brand-tint/40')}
              >
                <NotificationRowContent item={item} />
              </DropdownMenuItem>
            ))
          )}
        </div>

        <DropdownMenuSeparator className="m-0" />
        <DropdownMenuItem asChild className="justify-center rounded-none py-2.5 text-sm font-semibold text-action">
          <Link to={ROUTES.account.notifications}>{t('notifications.seeAll')}</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
