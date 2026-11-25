import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { adminApi } from '@/api'
import UserDetailDialog from '@/components/admin/UserDetailDialog'
import UserStatusBadge from '@/components/admin/UserStatusBadge'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { useAsync } from '@/hooks/useAsync'
import { cn } from '@/lib/utils'
import type { AdminUser, AdminUserQuery, AdminUserSort, Role, UserStatus } from '@/types'
import { currentIntlLocale } from '@/utils/format'

const LIMIT = 20
const STATUSES: UserStatus[] = ['ACTIVE', 'LOCKED', 'SUSPENDED']
const ROLES: Role[] = ['BUYER', 'SELLER', 'STAFF', 'ADMIN']
const SORTS = [
  { value: 'fullName:ASC', key: 'nameAsc' },
  { value: 'fullName:DESC', key: 'nameDesc' },
  { value: 'createdAt:DESC', key: 'newest' },
  { value: 'createdAt:ASC', key: 'oldest' },
  { value: 'email:ASC', key: 'emailAsc' },
] as const

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(-2)
    .join('')
    .toUpperCase()

// /admin/users (FE-215): tìm, lọc, sắp xếp, phân trang danh sách người dùng; bấm 1 dòng để quản lý.
// Bộ lọc nằm trên URL để F5 / Back giữ nguyên.
export default function AdminUsersPage() {
  const { t } = useTranslation('admin')
  const [params, setParams] = useSearchParams()
  const [openId, setOpenId] = useState<string | null>(null)

  const [sortBy, sortOrder] = (params.get('sort') ?? 'fullName:ASC').split(':') as [AdminUserSort, 'ASC' | 'DESC']
  const query: AdminUserQuery = {
    search: params.get('search') || undefined,
    status: (params.get('status') as UserStatus) || undefined,
    role: (params.get('role') as Role) || undefined,
    sortBy,
    sortOrder,
    page: Number(params.get('page')) || 1,
    limit: LIMIT,
  }
  const result = useAsync(() => adminApi.listUsers(query), [JSON.stringify(query)])
  const hasFilters = Boolean(query.search || query.status || query.role)

  // Sau khi khoá / đổi role / xoá: chỉ dùng kết quả của request đó, không GET lại danh sách.
  // user = null là vừa xoá; user không còn khớp bộ lọc trạng thái / role thì bỏ dòng khỏi trang, giảm tổng
  const applyChange = (user: AdminUser | null) => {
    const id = user?.id ?? openId
    const leaves = !user || (query.status && user.status !== query.status) || (query.role && !user.roles.includes(query.role))
    result.setData((page) => {
      if (!page) return page
      if (!leaves) return { ...page, items: page.items.map((u) => (u.id === id ? { ...u, ...user } : u)) }
      const totalItems = Math.max(0, page.meta.totalItems - 1)
      const totalPages = Math.max(1, Math.ceil(totalItems / page.meta.limit))
      return { items: page.items.filter((u) => u.id !== id), meta: { ...page.meta, totalItems, totalPages, hasNextPage: page.meta.page < totalPages } }
    })
  }

  const update = (patch: Record<string, string | undefined>) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      if (!('page' in patch)) next.delete('page')
      return next
    })

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    update({ search: String(new FormData(event.currentTarget).get('search') ?? '').trim() || undefined })
  }

  const data = result.data

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="m-0 text-xs text-muted">{t('console')}</p>
          <h1 className="m-0 text-2xl font-semibold">{t('users.title')}</h1>
        </div>
        {data && <p className="m-0 text-sm text-muted">{t('users.count', { amount: data.meta.totalItems.toLocaleString(currentIntlLocale()) })}</p>}
      </header>

      <section aria-label={t('filtersAria')} className="flex flex-col gap-3 rounded border border-line bg-surface p-4 md:flex-row md:items-center">
        <form role="search" onSubmit={submitSearch} className="flex flex-1 gap-2">
          <Input
            key={query.search ?? ''}
            name="search"
            type="search"
            defaultValue={query.search}
            placeholder={t('users.searchPlaceholder')}
            aria-label={t('users.searchAria')}
          />
          <Button type="submit" variant="secondary" aria-label={t('searchButton')}>
            <Icon name="search" className="text-[18px]" />
          </Button>
        </form>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:flex">
          <NativeSelect aria-label={t('users.roleAria')} value={query.role ?? ''} onChange={(e) => update({ role: e.target.value || undefined })}>
            <option value="">{t('users.allRoles')}</option>
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {t(`roles.${role}`)}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect aria-label={t('users.statusAria')} value={query.status ?? ''} onChange={(e) => update({ status: e.target.value || undefined })}>
            <option value="">{t('users.allStatuses')}</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {t(`userStatus.${status}`)}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect aria-label={t('users.sortAria')} value={`${sortBy}:${sortOrder}`} onChange={(e) => update({ sort: e.target.value === 'fullName:ASC' ? undefined : e.target.value })}>
            {SORTS.map((sort) => (
              <option key={sort.value} value={sort.value}>
                {t(`users.sort.${sort.key}`)}
              </option>
            ))}
          </NativeSelect>
        </div>
        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={() => setParams(new URLSearchParams())}>
            {t('reset')}
          </Button>
        )}
      </section>

      {result.error ? (
        <SectionError error={result.error} onRetry={result.reload} />
      ) : !data ? (
        <div className="flex flex-col gap-2 rounded border border-line bg-surface p-4" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton h-12" />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <EmptyState
          icon="person"
          title={t('users.emptyTitle')}
          description={hasFilters ? t('users.emptyFiltered') : t('users.emptyNone')}
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={() => setParams(new URLSearchParams())}>
                {t('clearFilters')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className={cn('relative overflow-x-auto rounded border border-line bg-surface transition-opacity', result.loading && 'opacity-60')}>
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="bg-canvas text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">{t('users.colUser')}</th>
                  <th className="px-4 py-3 font-semibold">{t('users.colContact')}</th>
                  <th className="px-4 py-3 font-semibold">{t('users.colRoles')}</th>
                  <th className="px-4 py-3 font-semibold">{t('users.colStatus')}</th>
                  <th className="px-4 py-3 font-semibold">
                    <span className="sr-only">{t('users.colActions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((user) => (
                  <tr key={user.id} className="border-t border-line hover:bg-canvas/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded bg-brand-tint text-xs font-bold text-action" aria-hidden="true">
                          {initialsOf(user.fullName)}
                        </span>
                        <div className="min-w-0">
                          <p className="m-0 truncate font-semibold">{user.fullName}</p>
                          <p className="m-0 text-xs text-muted">{t('users.joined', { date: new Date(user.createdAt).toLocaleDateString(currentIntlLocale()) })}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="m-0 break-all">{user.email}</p>
                      <p className="m-0 text-xs text-muted tabular-nums">{user.phone || '—'}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {user.roles.map((role) => (
                          <span key={role} className="rounded border border-line px-1.5 py-0.5 text-[11px] font-semibold">
                            {t(`roles.${role}`, { defaultValue: role })}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <UserStatusBadge status={user.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="secondary" size="sm" onClick={() => setOpenId(user.id)} aria-label={t('users.manageAria', { name: user.fullName })}>
                        {t('manage')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={data.meta} onPageChange={(page) => update({ page: page > 1 ? String(page) : undefined })} />
        </>
      )}

      <UserDetailDialog userId={openId} onClose={() => setOpenId(null)} onChanged={applyChange} />
    </div>
  )
}
