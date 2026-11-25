import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { adminApi, toApiError } from '@/api'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import Icon from '@/components/common/Icon'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { AdminUser, Role } from '@/types'
import { currentIntlLocale } from '@/utils/format'
import UserStatusBadge from './UserStatusBadge'

const ROLES: Role[] = ['BUYER', 'SELLER', 'STAFF', 'ADMIN']

type Action = 'lock' | 'unlock' | 'delete'

interface UserDetailDialogProps {
  userId: string | null
  onClose: () => void
  /** Gọi sau mỗi thay đổi: có user mới thì danh sách sửa đúng dòng đó; null (đã xoá) thì danh sách tải lại */
  onChanged: (user: AdminUser | null) => void
}

const formatDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(currentIntlLocale()) : '—')

// Chi tiết 1 người dùng: thông tin, gán / bỏ role, khoá / mở khoá, xoá (FE-215)
export default function UserDetailDialog({ userId, onClose, onChanged }: UserDetailDialogProps) {
  const { t } = useTranslation('admin')
  const { user: me } = useAuth()
  const { showToast } = useToast()
  const detail = useAsync(() => (userId ? adminApi.getUser(userId) : Promise.resolve(null)), [userId])
  const [busyRole, setBusyRole] = useState<Role | null>(null)
  const [action, setAction] = useState<Action | null>(null)

  const user = detail.data
  const isMe = user?.id === me?.id

  const toggleRole = async (role: Role) => {
    if (!user) return
    const has = user.roles.includes(role)
    setBusyRole(role)
    try {
      if (has) await adminApi.revokeRole(user.id, role)
      else await adminApi.assignRole(user.id, role)
      showToast({ type: 'success', title: t(has ? 'userDetail.roleRemoved' : 'userDetail.roleAdded', { role: t(`roles.${role}`) }) })
      // Cập nhật role tại chỗ, khỏi GET lại chi tiết (DELETE role của BE không trả nội dung)
      const updated = { ...user, roles: has ? user.roles.filter((r) => r !== role) : [...user.roles, role] }
      detail.setData(() => updated)
      onChanged(updated)
    } catch (e) {
      showToast({ type: 'error', title: t('userDetail.roleFailed'), message: toApiError(e).message })
    } finally {
      setBusyRole(null)
    }
  }

  const runAction = async () => {
    if (!user || !action) return
    try {
      // Khoá / mở khoá: BE trả lại user mới, dùng luôn thay vì GET lại chi tiết
      const updated =
        action === 'lock' ? await adminApi.lockUser(user.id) : action === 'unlock' ? await adminApi.unlockUser(user.id) : null
      if (action === 'delete') await adminApi.deleteUser(user.id)
      showToast({
        type: 'success',
        title: t(action === 'lock' ? 'userDetail.locked' : action === 'unlock' ? 'userDetail.unlocked' : 'userDetail.deleted'),
        message: user.email,
      })
      onChanged(updated)
      if (action === 'delete') onClose()
      else detail.setData(() => updated)
    } catch (e) {
      showToast({ type: 'error', title: t('userDetail.updateFailed'), message: toApiError(e).message })
      throw e
    }
  }

  const email = user?.email ?? ''
  const CONFIRM: Record<Action, { title: string; description: string; label: string }> = {
    lock: { title: t('userDetail.confirm.lockTitle'), description: t('userDetail.confirm.lockDesc', { email }), label: t('userDetail.confirm.lockLabel') },
    unlock: { title: t('userDetail.confirm.unlockTitle'), description: t('userDetail.confirm.unlockDesc', { email }), label: t('userDetail.confirm.unlockLabel') },
    delete: { title: t('userDetail.confirm.deleteTitle'), description: t('userDetail.confirm.deleteDesc', { email }), label: t('userDetail.confirm.deleteLabel') },
  }

  return (
    <>
      <Dialog open={userId !== null} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{t('userDetail.title')}</DialogTitle>
            <DialogDescription>{t('userDetail.description')}</DialogDescription>
          </DialogHeader>

          {detail.error ? (
            <SectionError error={detail.error} onRetry={detail.reload} />
          ) : !user ? (
            <div className="flex flex-col gap-2" aria-busy="true">
              <div className="skeleton h-6 w-1/2" />
              <div className="skeleton h-20" />
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-semibold">{user.fullName}</span>
                <UserStatusBadge status={user.status} />
                {isMe && <span className="rounded bg-canvas px-2 py-0.5 text-[11px] font-bold text-muted">{t('you')}</span>}
              </div>
              <dl className="m-0 grid grid-cols-[120px_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
                <dt className="text-muted">{t('userDetail.email')}</dt>
                <dd className="m-0 break-all">{user.email}</dd>
                <dt className="text-muted">{t('userDetail.phone')}</dt>
                <dd className="m-0">{user.phone || '—'}</dd>
                <dt className="text-muted">{t('userDetail.dateOfBirth')}</dt>
                <dd className="m-0">{formatDate(user.dateOfBirth)}</dd>
                <dt className="text-muted">{t('userDetail.address')}</dt>
                <dd className="m-0">{user.address || '—'}</dd>
                <dt className="text-muted">{t('userDetail.joined')}</dt>
                <dd className="m-0">{formatDate(user.createdAt)}</dd>
              </dl>

              <fieldset className="m-0 border-0 p-0">
                <legend className="mb-2 p-0 text-[13px] font-semibold">{t('userDetail.roles')}</legend>
                <div className="flex flex-wrap gap-2">
                  {ROLES.map((role) => {
                    const has = user.roles.includes(role)
                    return (
                      <button
                        key={role}
                        type="button"
                        aria-pressed={has}
                        disabled={busyRole !== null || (isMe && role === 'ADMIN')}
                        title={isMe && role === 'ADMIN' ? t('userDetail.cannotRemoveOwnAdmin') : undefined}
                        onClick={() => toggleRole(role)}
                        className={cn(
                          'inline-flex h-8 items-center gap-1.5 rounded border px-3 text-[13px] transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                          has ? 'border-action bg-brand-tint font-semibold text-action' : 'border-line text-muted hover:border-action hover:text-action',
                        )}
                      >
                        <Icon name={has ? 'check_circle' : 'add'} className="text-[16px]" />
                        {t(`roles.${role}`)}
                      </button>
                    )
                  })}
                </div>
              </fieldset>

              {!isMe && (
                <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                  {user.status === 'LOCKED' ? (
                    <Button variant="secondary" onClick={() => setAction('unlock')}>
                      <Icon name="lock" className="text-[18px]" />
                      {t('userDetail.unlockAccount')}
                    </Button>
                  ) : user.status === 'ACTIVE' ? (
                    <Button variant="secondary" onClick={() => setAction('lock')}>
                      <Icon name="lock" className="text-[18px]" />
                      {t('userDetail.lockAccount')}
                    </Button>
                  ) : (
                    <p className="m-0 text-[13px] text-muted">{t('userDetail.suspendedNote')}</p>
                  )}
                  <Button variant="ghost" className="text-danger" onClick={() => setAction('delete')}>
                    <Icon name="delete" className="text-[18px]" />
                    {t('userDetail.deleteAccount')}
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {action && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setAction(null)}
          title={CONFIRM[action].title}
          description={CONFIRM[action].description}
          confirmLabel={CONFIRM[action].label}
          destructive={action !== 'unlock'}
          onConfirm={runAction}
        />
      )}
    </>
  )
}
