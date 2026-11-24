import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { toApiError, usersApi } from '@/api'
import { loadLocations } from '@/api/locations'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import type { Address, AddressBody } from '@/types'
import { addressText, isShippableAddress } from '@/utils/address'
import AddressForm from './AddressForm'

// Sổ địa chỉ nhận hàng (CRUD /users/addresses): thêm, sửa, xoá, đặt mặc định. Form theo GHN 2 cấp (Tỉnh → Phường).
// Địa chỉ cũ 3 cấp hiện nhãn "Needs update": vẫn xem được (ghép tên từ file tĩnh GSO) nhưng phải cập nhật mới đặt hàng được.
export default function AddressBook() {
  const { t } = useTranslation('account')
  const { showToast } = useToast()
  const addresses = useAsync(() => usersApi.getAddresses(), [])
  const locations = useAsync(() => loadLocations(), [])
  // null: đóng; 'new': thêm mới; Address: đang sửa
  const [editing, setEditing] = useState<Address | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Address | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const list = addresses.data ?? []
  // File GSO chỉ để hiện tên cho địa chỉ cũ: lỗi thì vẫn hiện số nhà, không chặn cả sổ địa chỉ
  const error = addresses.error

  // BE trả lại địa chỉ vừa lưu: cập nhật danh sách tại chỗ, khỏi GET /users/addresses lần nữa.
  // Giống BE: đặt 1 địa chỉ làm mặc định thì các địa chỉ khác bỏ mặc định; mặc định luôn đứng đầu.
  const applySaved = (saved: Address) =>
    addresses.setData((current = []) => {
      const others = (a: Address) => (saved.isDefault ? { ...a, isDefault: false } : a)
      const next = current.some((a) => a.id === saved.id)
        ? current.map((a) => (a.id === saved.id ? saved : others(a)))
        : [...current.map(others), saved]
      return next.sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
    })

  const save = async (body: AddressBody) => {
    const saved = editing === 'new' ? await usersApi.createAddress(body) : editing ? await usersApi.updateAddress(editing.id, body) : null
    showToast({ type: 'success', title: editing === 'new' ? t('addressBook.added') : t('addressBook.updated') })
    setEditing(null)
    if (saved) applySaved(saved)
  }

  const makeDefault = async (address: Address) => {
    setBusyId(address.id)
    try {
      applySaved(await usersApi.updateAddress(address.id, { isDefault: true }))
      showToast({ type: 'success', title: t('addressBook.defaultChanged') })
    } catch (e) {
      showToast({ type: 'error', title: t('addressBook.defaultFailed'), message: toApiError(e).message })
    } finally {
      setBusyId(null)
    }
  }

  const remove = async () => {
    if (!deleting) return
    try {
      await usersApi.deleteAddress(deleting.id)
      showToast({ type: 'success', title: t('addressBook.deleted') })
      // BE không tự chọn địa chỉ mặc định mới khi xoá: chỉ cần bỏ địa chỉ đó khỏi danh sách
      const removedId = deleting.id
      addresses.setData((current = []) => current.filter((a) => a.id !== removedId))
    } catch (e) {
      showToast({ type: 'error', title: t('addressBook.deleteFailed'), message: toApiError(e).message })
      throw e
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <SectionError
          error={error}
          onRetry={() => {
            addresses.reload()
            locations.reload()
          }}
        />
      ) : !addresses.data ? (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="skeleton h-28" />
          <div className="skeleton h-28" />
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          icon="location_on"
          title={t('addressBook.emptyTitle')}
          description={t('addressBook.emptyText')}
          action={<Button onClick={() => setEditing('new')}>{t('addressBook.add')}</Button>}
        />
      ) : (
        <>
          <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-2">
            {list.map((address) => (
              <li key={address.id} className="flex flex-col gap-2 rounded border border-line bg-surface p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Icon name="location_on" className="text-[18px] text-action" />
                  <span className="font-semibold">{address.recipientName}</span>
                  <span className="text-[13px] text-muted">{address.recipientPhone}</span>
                  {address.isDefault && (
                    <span className="rounded bg-brand-tint px-1.5 py-0.5 text-[11px] font-bold text-action">{t('addressBook.default')}</span>
                  )}
                  {!isShippableAddress(address) && (
                    <span className="rounded bg-amber/15 px-1.5 py-0.5 text-[11px] font-bold text-amber-on-white">{t('addressBook.needsUpdate')}</span>
                  )}
                </div>
                <p className="m-0 text-sm text-ink">{addressText(address, locations.data)}</p>
                {!isShippableAddress(address) && (
                  <p className="m-0 text-xs text-muted">{t('addressBook.oldFormat')}</p>
                )}
                <div className="mt-auto flex flex-wrap gap-2 pt-1">
                  <Button variant={isShippableAddress(address) ? 'secondary' : 'default'} size="sm" onClick={() => setEditing(address)}>
                    {isShippableAddress(address) ? t('actions.edit', { ns: 'common' }) : t('addressBook.update')}
                  </Button>
                  {!address.isDefault && (
                    <Button variant="secondary" size="sm" disabled={busyId === address.id} onClick={() => makeDefault(address)}>
                      {t('addressBook.setDefault')}
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" className="text-danger" onClick={() => setDeleting(address)}>
                    {t('actions.delete', { ns: 'common' })}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <div>
            <Button variant="secondary" onClick={() => setEditing('new')}>
              <Icon name="add" className="text-[18px]" />
              {t('addressBook.add')}
            </Button>
          </div>
        </>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing === 'new' ? t('addressBook.add') : t('addressBook.edit')}</DialogTitle>
            <DialogDescription>{t('addressBook.dialogText')}</DialogDescription>
          </DialogHeader>
          {editing !== null && (
            <AddressForm
              address={editing === 'new' ? undefined : editing}
              forceDefault={editing === 'new' && list.length === 0}
              onSubmit={save}
              onCancel={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t('addressBook.deleteTitle')}
        description={deleting ? `${deleting.recipientName}, ${addressText(deleting, locations.data)}` : undefined}
        confirmLabel={t('actions.delete', { ns: 'common' })}
        destructive
        onConfirm={remove}
      />
    </div>
  )
}
