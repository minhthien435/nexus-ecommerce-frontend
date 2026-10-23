import { useState } from 'react'
import { toApiError, usersApi } from '@/api'
import { loadLocations, type Locations } from '@/api/locations'
import AddressForm from '@/components/account/AddressForm'
import NexusLoader from '@/components/common/NexusLoader'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import type { Address, AddressBody } from '@/types'

interface CheckoutAddressSectionProps {
  addresses: Address[]
  selectedAddressId: string | null
  isLoading: boolean
  onSelectAddress: (addressId: string) => void
  onAddressCreated: (address: Address) => void
}

export default function CheckoutAddressSection({
  addresses,
  selectedAddressId,
  isLoading,
  onSelectAddress,
  onAddressCreated,
}: CheckoutAddressSectionProps) {
  const { showToast } = useToast()
  const locations = useAsync<Locations>(() => loadLocations(), [])
  const [isAddingNew, setIsAddingNew] = useState(false)
  const [isChangingAddress, setIsChangingAddress] = useState(false)

  const selectedAddress = addresses.find((addr) => addr.id === selectedAddressId) ?? addresses[0] ?? null

  const handleCreateAddress = async (body: AddressBody) => {
    try {
      const created = await usersApi.createAddress(body)
      showToast({ type: 'success', title: 'Address added', message: 'Delivery address created successfully.' })
      onAddressCreated(created)
      onSelectAddress(created.id)
      setIsAddingNew(false)
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not add address',
        message: toApiError(err).message,
      })
      throw err
    }
  }

  const formatFullAddress = (addr: Address) => {
    if (!locations.data) return addr.addressLine
    return locations.data.format(addr)
  }

  return (
    <section className="rounded border border-line bg-surface p-4 sm:p-5 shadow-2xs">
      <div className="flex items-center justify-between pb-3 border-b border-line mb-4">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-text text-surface flex items-center justify-center text-xs font-bold">
            1
          </span>
          <h2 className="text-base font-bold text-text">Delivery Address</h2>
        </div>

        {addresses.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsChangingAddress(true)}
            className="text-action hover:text-action/90 text-xs font-semibold gap-1"
          >
            <Icon name="edit" className="text-[14px]" />
            <span>Change</span>
          </Button>
        )}
      </div>

      {isLoading ? (
        <NexusLoader size={30} className="py-4" />
      ) : addresses.length === 0 ? (
        <div className="py-6 text-center border-2 border-dashed border-line rounded p-6">
          <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center mx-auto text-text-secondary mb-2">
            <Icon name="location_on" className="text-xl" />
          </div>
          <p className="text-sm font-semibold text-text mb-1">No shipping addresses found</p>
          <p className="text-xs text-text-secondary mb-4">
            Please add a delivery address to complete your checkout.
          </p>
          <Button
            type="button"
            size="sm"
            onClick={() => setIsAddingNew(true)}
            className="bg-brand hover:bg-brand/90 text-white font-semibold text-xs"
          >
            <Icon name="add" className="text-[14px] mr-1" />
            Add Delivery Address
          </Button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded bg-surface-container-low border border-line">
          <div className="space-y-1 text-sm">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-text">{selectedAddress?.recipientName}</span>
              <span className="text-xs text-text-secondary">({selectedAddress?.recipientPhone})</span>
              {selectedAddress?.isDefault && (
                <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-brand/10 text-action">
                  Default
                </span>
              )}
            </div>
            <p className="text-xs text-text-secondary leading-relaxed">
              {selectedAddress ? formatFullAddress(selectedAddress) : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsAddingNew(true)}
              className="text-xs shrink-0"
            >
              <Icon name="add" className="text-[14px] mr-1" />
              New Address
            </Button>
          </div>
        </div>
      )}

      {/* Dialog Change Address */}
      <Dialog open={isChangingAddress} onOpenChange={setIsChangingAddress}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Select Delivery Address</DialogTitle>
            <DialogDescription>
              Choose where you want your order to be delivered.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2.5 max-h-96 overflow-y-auto py-2">
            {addresses.map((address) => {
              const isSelected = address.id === selectedAddress?.id
              return (
                <label
                  key={address.id}
                  className={`flex items-start gap-3 p-3 rounded border cursor-pointer transition-colors ${
                    isSelected
                      ? 'border-brand bg-brand/5'
                      : 'border-line hover:border-text-secondary/50 bg-surface'
                  }`}
                >
                  <input
                    type="radio"
                    name="addressSelection"
                    checked={isSelected}
                    onChange={() => {
                      onSelectAddress(address.id)
                      setIsChangingAddress(false)
                    }}
                    className="mt-1 text-brand focus:ring-brand"
                  />
                  <div className="flex-1 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-text">{address.recipientName}</span>
                      <span className="text-xs text-text-secondary">({address.recipientPhone})</span>
                      {address.isDefault && (
                        <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-brand/10 text-action">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-text-secondary mt-1">
                      {formatFullAddress(address)}
                    </p>
                  </div>
                </label>
              )
            })}
          </div>

          <div className="flex justify-between items-center pt-2 border-t border-line">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsChangingAddress(false)
                setIsAddingNew(true)
              }}
              className="text-xs"
            >
              <Icon name="add" className="text-[14px] mr-1" />
              Add New Address
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setIsChangingAddress(false)}
              className="text-xs"
            >
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog Add New Address */}
      <Dialog open={isAddingNew} onOpenChange={setIsAddingNew}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Delivery Address</DialogTitle>
            <DialogDescription>
              Enter the recipient information and delivery address.
            </DialogDescription>
          </DialogHeader>

          {locations.data ? (
            <AddressForm
              locations={locations.data}
              forceDefault={addresses.length === 0}
              onSubmit={handleCreateAddress}
              onCancel={() => setIsAddingNew(false)}
            />
          ) : (
            <div className="py-8 flex justify-center text-text-secondary text-sm">
              <Icon name="progress_activity" className="animate-spin text-xl mr-2" />
              <span>Loading provinces and districts...</span>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
