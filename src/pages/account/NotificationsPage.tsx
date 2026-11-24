import { useTranslation } from 'react-i18next'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { notificationApi } from '@/api'
import AccountSidebar from '@/components/account/AccountSidebar'
import Breadcrumb from '@/components/common/Breadcrumb'
import EmptyState from '@/components/common/EmptyState'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import NotificationRowContent from '@/components/notifications/NotificationRowContent'
import NotificationSettings from '@/components/notifications/NotificationSettings'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { NOTIFICATION_TYPE_INFO, notificationTypeLabel } from '@/constants/notifications'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { useNotifications } from '@/hooks/useNotifications'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { NotificationItem, NotificationType } from '@/types'
import { toAppPath } from '@/utils/notifications'

const LIMIT = 20
const TYPE_OPTIONS = Object.keys(NOTIFICATION_TYPE_INFO) as NotificationType[]
const isNotificationType = (value: string | null): value is NotificationType =>
  value !== null && value in NOTIFICATION_TYPE_INFO

// /account/notifications (N3): tất cả thông báo (lọc chưa đọc / theo loại, phân trang) và tab cài đặt
// (bật / tắt từng loại, chỉ BUYER / SELLER). Tab, bộ lọc, trang nằm trên URL nên F5 / Back giữ nguyên.
export default function NotificationsPage() {
  const { t } = useTranslation('account')
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const view = params.get('view') === 'settings' ? 'settings' : 'all'
  const canManage = Boolean(user?.roles.some((r) => r === 'BUYER' || r === 'SELLER'))

  if (!user) return null

  const setView = (next: 'all' | 'settings') =>
    setParams(() => {
      const p = new URLSearchParams()
      if (next === 'settings') p.set('view', 'settings')
      return p
    })

  return (
    <main className="page-container flex flex-col gap-4 py-4 sm:py-6">
      <Breadcrumb
        items={[
          { label: t('nav.home', { ns: 'common' }), to: ROUTES.home },
          { label: t('breadcrumb.myAccount'), to: ROUTES.account.profile },
          { label: t('breadcrumb.notifications') },
        ]}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <AccountSidebar user={user} />
        <div className="flex min-w-0 flex-col gap-4">
          <header className="rounded border border-line bg-surface p-4 sm:p-6">
            <h1 className="m-0 text-xl font-semibold sm:text-2xl">{t('notifications.title')}</h1>
            <p className="m-0 mt-1 text-sm text-muted">{t('notifications.subtitle')}</p>
          </header>

          {canManage && (
            <nav aria-label={t('notifications.sections')} className="flex gap-1 rounded border border-line bg-surface px-2">
              {(['all', 'settings'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  aria-current={view === tab ? 'page' : undefined}
                  onClick={() => setView(tab)}
                  className={cn(
                    '-mb-px cursor-pointer border-0 border-b-2 bg-transparent px-3 py-3 text-sm whitespace-nowrap transition-colors',
                    view === tab ? 'border-action font-semibold text-action' : 'border-transparent text-muted hover:text-ink',
                  )}
                >
                  {tab === 'all' ? t('notifications.tabAll') : t('notifications.tabSettings')}
                </button>
              ))}
            </nav>
          )}

          {view === 'settings' && canManage ? <NotificationSettings /> : <NotificationList />}
        </div>
      </div>
    </main>
  )
}

function NotificationList() {
  const { t } = useTranslation('account')
  const { unreadCount, markAsRead, markAllAsRead, subscribeNew } = useNotifications()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const unreadOnly = params.get('filter') === 'unread'
  const rawType = params.get('type')
  const type = isNotificationType(rawType) ? rawType : undefined
  const page = Number(params.get('page')) || 1
  const list = useAsync(() => notificationApi.listNotifications({ page, limit: LIMIT, unreadOnly, type }), [page, unreadOnly, type])
  const [markingAll, setMarkingAll] = useState(false)

  // Tin mới qua socket: đang ở trang 1 và khớp bộ lọc thì thêm vào đầu, không cần tải lại
  const { setData } = list
  useEffect(
    () =>
      subscribeNew((item) => {
        if (page !== 1 || (type && item.type !== type)) return
        setData((current) =>
          current && !current.items.some((n) => n.id === item.id)
            ? { items: [item, ...current.items].slice(0, LIMIT), meta: { ...current.meta, totalItems: current.meta.totalItems + 1 } }
            : current,
        )
      }),
    [subscribeNew, setData, page, type],
  )

  const go = (next: { unreadOnly?: boolean; type?: NotificationType | null; page?: number }) =>
    setParams((current) => {
      const p = new URLSearchParams(current)
      const nextUnread = 'unreadOnly' in next ? next.unreadOnly : unreadOnly
      const nextType = 'type' in next ? next.type : type
      if (nextUnread) p.set('filter', 'unread')
      else p.delete('filter')
      if (nextType) p.set('type', nextType)
      else p.delete('type')
      if (next.page && next.page > 1) p.set('page', String(next.page))
      else p.delete('page')
      return p
    })

  const setRead = (ids: 'all' | string) =>
    setData((current) =>
      current
        ? { ...current, items: current.items.map((n) => (ids === 'all' || n.id === ids ? { ...n, isRead: true } : n)) }
        : current,
    )

  const open = async (item: NotificationItem) => {
    const path = toAppPath(item.actionUrl)
    if (!item.isRead) {
      setRead(item.id)
      if (!(await markAsRead(item)) && !path) {
        showToast({ type: 'error', title: t('notifications.updateOneFailed'), message: t('tryLater', { ns: 'common' }) })
        list.reload()
      }
    }
    if (path) navigate(path)
  }

  const readAll = async () => {
    setMarkingAll(true)
    const ok = await markAllAsRead()
    setMarkingAll(false)
    if (ok) setRead('all')
    else showToast({ type: 'error', title: t('notifications.updateFailed'), message: t('tryLater', { ns: 'common' }) })
  }

  const data = list.data
  const filtered = unreadOnly || Boolean(type)

  return (
    <section aria-label={t('notifications.tabAll')} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded border border-line bg-surface p-3">
        <div className="flex gap-1" role="group" aria-label={t('notifications.show')}>
          {[
            { label: t('notifications.all'), value: false },
            { label: unreadCount > 0 ? t('notifications.unreadCount', { count: unreadCount }) : t('notifications.unread'), value: true },
          ].map((chip) => (
            <button
              key={chip.label}
              type="button"
              aria-pressed={unreadOnly === chip.value}
              onClick={() => go({ unreadOnly: chip.value, page: 1 })}
              className={cn(
                'cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
                unreadOnly === chip.value ? 'border-action bg-brand-tint text-action' : 'border-line bg-surface text-muted hover:text-ink',
              )}
            >
              {chip.label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs text-muted">
          <span className="max-sm:sr-only">{t('notifications.type')}</span>
          <NativeSelect
            value={type ?? ''}
            onChange={(e) => go({ type: isNotificationType(e.target.value) ? e.target.value : null, page: 1 })}
            className="h-8 w-52 max-w-full text-xs"
            aria-label={t('notifications.typeLabel')}
          >
            <option value="">{t('notifications.allTypes')}</option>
            {TYPE_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {notificationTypeLabel(value)}
              </option>
            ))}
          </NativeSelect>
        </label>
        <Button
          variant="secondary"
          size="sm"
          className="ml-auto"
          onClick={() => void readAll()}
          disabled={markingAll || unreadCount === 0}
        >
          {t('notifications.markAllRead')}
        </Button>
      </div>

      {list.error ? (
        <SectionError error={list.error} onRetry={list.reload} />
      ) : !data ? (
        <div className="flex flex-col gap-2 rounded border border-line bg-surface p-3" aria-busy="true">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="skeleton h-16" />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <EmptyState
          icon="notifications"
          title={filtered ? t('notifications.emptyFiltered') : t('notifications.empty')}
          description={
            filtered ? t('notifications.emptyFilteredText') : t('notifications.emptyText')
          }
          action={
            filtered ? (
              <Button variant="secondary" onClick={() => go({ unreadOnly: false, type: null, page: 1 })}>
                {t('notifications.showAll')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul
            className={cn(
              'm-0 flex list-none flex-col divide-y divide-line overflow-hidden rounded border border-line bg-surface p-0 transition-opacity',
              list.loading && 'opacity-60',
            )}
          >
            {data.items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => void open(item)}
                  className={cn(
                    'flex w-full cursor-pointer border-0 px-4 py-3 text-left transition-colors hover:bg-canvas',
                    item.isRead ? 'bg-surface' : 'bg-brand-tint/40',
                  )}
                >
                  <NotificationRowContent item={item} clampContent={false} />
                </button>
              </li>
            ))}
          </ul>
          <Pagination
            meta={{
              page: data.meta.page,
              totalPages: data.meta.totalPages,
              hasNextPage: data.meta.page < data.meta.totalPages,
              hasPrevPage: data.meta.page > 1,
            }}
            onPageChange={(next) => go({ page: next })}
          />
        </>
      )}
    </section>
  )
}
