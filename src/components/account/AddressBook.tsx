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
import AddressForm from './AddressForm'

// Sổ địa chỉ nhận hàng (CRUD /users/addresses): thêm, sửa, xoá, đặt mặc định. Dùng lại ở Checkout (FE-304).
export default function AddressBook() {
  const { showToast } = useToast()
  const addresses = useAsync(() => usersApi.getAddresses(), [])
  const locations = useAsync(() => loadLocations(), [])
  // null: đóng; 'new': thêm mới; Address: đang sửa
  const [editing, setEditing] = useState<Address | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Address | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const list = addresses.data ?? []
  const error = addresses.error || locations.error

  const save = async (body: AddressBody) => {
    if (editing === 'new') await usersApi.createAddress(body)
    else if (editing) await usersApi.updateAddress(editing.id, body)
    showToast({ type: 'success', title: editing === 'new' ? 'Address added' : 'Address updated' })
    setEditing(null)
    addresses.reload()
  }

  const makeDefault = async (address: Address) => {
    setBusyId(address.id)
    try {
      await usersApi.updateAddress(address.id, { isDefault: true })
      showToast({ type: 'success', title: 'Default address changed' })
      addresses.reload()
    } catch (e) {
      showToast({ type: 'error', title: 'Could not change the default address', message: toApiError(e).message })
    } finally {
      setBusyId(null)
    }
  }

  const remove = async () => {
    if (!deleting) return
    try {
      await usersApi.deleteAddress(deleting.id)
      showToast({ type: 'success', title: 'Address deleted' })
      addresses.reload()
    } catch (e) {
      showToast({ type: 'error', title: 'Could not delete the address', message: toApiError(e).message })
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
      ) : !addresses.data || !locations.data ? (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="skeleton h-28" />
          <div className="skeleton h-28" />
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          icon="location_on"
          title="No saved addresses"
          description="Add a delivery address to check out faster."
          action={<Button onClick={() => setEditing('new')}>Add address</Button>}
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
                    <span className="rounded bg-brand-tint px-1.5 py-0.5 text-[11px] font-bold text-action">Default</span>
                  )}
                </div>
                <p className="m-0 text-sm text-ink">{locations.data!.format(address)}</p>
                <div className="mt-auto flex flex-wrap gap-2 pt-1">
                  <Button variant="secondary" size="sm" onClick={() => setEditing(address)}>
                    Edit
                  </Button>
                  {!address.isDefault && (
                    <Button variant="secondary" size="sm" disabled={busyId === address.id} onClick={() => makeDefault(address)}>
                      Set as default
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" className="text-danger" onClick={() => setDeleting(address)}>
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <div>
            <Button variant="secondary" onClick={() => setEditing('new')}>
              <Icon name="add" className="text-[18px]" />
              Add address
            </Button>
          </div>
        </>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing === 'new' ? 'Add address' : 'Edit address'}</DialogTitle>
            <DialogDescription>Orders are delivered to this address.</DialogDescription>
          </DialogHeader>
          {editing !== null && locations.data && (
            <AddressForm
              locations={locations.data}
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
        title="Delete this address?"
        description={deleting ? `${deleting.recipientName}, ${locations.data?.format(deleting) ?? deleting.addressLine}` : undefined}
        confirmLabel="Delete"
        destructive
        onConfirm={remove}
      />
    </div>
  )
}
