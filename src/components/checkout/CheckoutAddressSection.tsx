import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { shippingApi, toApiError, usersApi } from '@/api'
import { loadLocations, type Locations } from '@/api/locations'
import AddressForm from '@/components/account/AddressForm'
import NexusLoader from '@/components/common/NexusLoader'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import type { Address, AddressBody, ShippingLocation } from '@/types'
import { isGhnAddress } from '@/utils/shipment'

const inFlightDistricts = new Set<string>()
const inFlightWards = new Set<string>()

interface CheckoutAddressSectionProps {
  addresses: Address[]
  selectedAddressId: string | null
  isLoading: boolean
  isLegacyAddress?: boolean
  onSelectAddress: (addressId: string) => void
  onAddressCreated: (address: Address) => void
  onAddressUpdated?: (address: Address) => void
}

export default function CheckoutAddressSection({
  addresses,
  selectedAddressId,
  isLoading,
  isLegacyAddress = false,
  onSelectAddress,
  onAddressCreated,
  onAddressUpdated,
}: CheckoutAddressSectionProps) {
  const { showToast } = useToast()
  const gsoLocations = useAsync<Locations>(() => loadLocations(), [])
  const ghnProvincesQuery = useAsync<ShippingLocation[]>(() => shippingApi.getProvinces(), [])
  const [districtsByProvince, setDistrictsByProvince] = useState<Record<string, ShippingLocation[]>>({})
  const [wardsByDistrict, setWardsByDistrict] = useState<Record<string, ShippingLocation[]>>({})

  const [isAddingNew, setIsAddingNew] = useState(false)
  const [editingAddress, setEditingAddress] = useState<Address | null>(null)
  const [isChangingAddress, setIsChangingAddress] = useState(false)

  const selectedAddress = addresses.find((addr) => addr.id === selectedAddressId) ?? addresses[0] ?? null

  const ensureDistricts = useCallback((provinceCode: string) => {
    const pid = Number(provinceCode)
    if (!Number.isInteger(pid) || pid < 200) return
    if (inFlightDistricts.has(provinceCode)) return
    inFlightDistricts.add(provinceCode)
    void shippingApi
      .getDistricts(provinceCode)
      .then((list) => {
        setDistrictsByProvince((prev) => ({ ...prev, [provinceCode]: list }))
      })
      .catch(() => {
        inFlightDistricts.delete(provinceCode)
      })
  }, [])

  const ensureWards = useCallback((districtCode: string) => {
    const did = Number(districtCode)
    if (!Number.isInteger(did) || did < 1000) return
    if (inFlightWards.has(districtCode)) return
    inFlightWards.add(districtCode)
    void shippingApi
      .getWards(districtCode)
      .then((list) => {
        setWardsByDistrict((prev) => ({ ...prev, [districtCode]: list }))
      })
      .catch(() => {
        inFlightWards.delete(districtCode)
      })
  }, [])

  // Preload GHN district/ward names for existing GHN addresses so full address renders with names
  useEffect(() => {
    for (const addr of addresses) {
      if (isGhnAddress(addr)) {
        ensureDistricts(addr.provinceCode)
        ensureWards(addr.districtCode)
      }
    }
  }, [addresses, ensureDistricts, ensureWards])

  // Bộ nạp địa giới chuẩn GHN truyền vào AddressForm khi tạo mới hoặc cập nhật địa chỉ ngay tại Checkout
  const ghnFormLocations = useMemo<Locations | null>(() => {
    const provinces = ghnProvincesQuery.data
    if (!provinces) return null
    return {
      provinces,
      districtsOf: (provinceCode: string) => {
        const list = districtsByProvince[provinceCode]
        if (!list) {
          ensureDistricts(provinceCode)
          return []
        }
        return list
      },
      wardsOf: (_provinceCode: string, districtCode: string) => {
        const list = wardsByDistrict[districtCode]
        if (!list) {
          ensureWards(districtCode)
          return []
        }
        return list
      },
      format: ({ addressLine, provinceCode, districtCode, wardCode }) => {
        const pName = provinces.find((p) => p.code === provinceCode)?.name
        const dName = districtsByProvince[provinceCode]?.find((d) => d.code === districtCode)?.name
        const wName = wardsByDistrict[districtCode]?.find((w) => w.code === wardCode)?.name
        return [addressLine, wName, dName, pName].filter(Boolean).join(', ')
      },
    }
  }, [ghnProvincesQuery.data, districtsByProvince, wardsByDistrict, ensureDistricts, ensureWards])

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

  const handleUpdateAddress = async (body: AddressBody) => {
    if (!editingAddress) return
    try {
      const updated = await usersApi.updateAddress(editingAddress.id, body)
      showToast({
        type: 'success',
        title: 'Address updated',
        message: 'Delivery address updated with GHN area codes.',
      })
      onAddressUpdated?.(updated)
      onSelectAddress(updated.id)
      setEditingAddress(null)
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Could not update address',
        message: toApiError(err).message,
      })
      throw err
    }
  }

  const formatFullAddress = (addr: Address) => {
    if (isGhnAddress(addr) && ghnFormLocations) {
      return ghnFormLocations.format(addr)
    }
    if (!gsoLocations.data) return addr.addressLine
    return gsoLocations.data.format(addr)
  }

  const openEditForGhn = (addr: Address) => {
    // Nếu địa chỉ đang giữ mã GSO cũ, làm trống 3 ô Tỉnh/Quận/Phường để người mua chọn lại mã GHN
    const prepared: Address = isGhnAddress(addr)
      ? addr
      : { ...addr, provinceCode: '', districtCode: '', wardCode: '' }
    setEditingAddress(prepared)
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
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded bg-surface-container-low border border-line">
            <div className="space-y-1 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-text">{selectedAddress?.recipientName}</span>
                <span className="text-xs text-text-secondary">({selectedAddress?.recipientPhone})</span>
                {selectedAddress?.isDefault && (
                  <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-brand/10 text-action">
                    Default
                  </span>
                )}
                {selectedAddress && !isLegacyAddress && isGhnAddress(selectedAddress) && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-700">
                    GHN Express
                  </span>
                )}
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                {selectedAddress ? formatFullAddress(selectedAddress) : ''}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {selectedAddress && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => openEditForGhn(selectedAddress)}
                  className="text-xs shrink-0"
                >
                  <Icon name="edit" className="text-[14px] mr-1" />
                  Edit
                </Button>
              )}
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

          {/* Cảnh báo địa chỉ cũ (mã GSO) chưa có mã Quận/Phường của GHN */}
          {isLegacyAddress && selectedAddress && (
            <div
              role="alert"
              className="rounded border border-amber-500/30 bg-amber-500/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900"
            >
              <div className="flex items-start gap-2">
                <Icon name="warning" className="text-[18px] text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="m-0 font-semibold">This address needs a GHN district & ward code</p>
                  <p className="m-0 mt-0.5 text-amber-800/90">
                    Please re-select the province, district, and ward so we can calculate the GHN shipping fee before placing your order.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => openEditForGhn(selectedAddress)}
                  className="bg-action hover:bg-action/90 text-white text-xs font-semibold"
                >
                  <Icon name="edit" className="text-[14px] mr-1" />
                  Update Address
                </Button>
                <Button asChild variant="secondary" size="sm" className="text-xs">
                  <Link to={ROUTES.account.profile}>Address Book</Link>
                </Button>
              </div>
            </div>
          )}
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
              const ghnReady = isGhnAddress(address)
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
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-text">{address.recipientName}</span>
                      <span className="text-xs text-text-secondary">({address.recipientPhone})</span>
                      {address.isDefault && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-brand/10 text-action">
                          Default
                        </span>
                      )}
                      {!ghnReady && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-800">
                          Needs GHN update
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

      {/* Dialog Add New Address (GHN locations) */}
      <Dialog open={isAddingNew} onOpenChange={setIsAddingNew}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Delivery Address</DialogTitle>
            <DialogDescription>
              Select your GHN province, district, and ward so shipping fees can be calculated accurately.
            </DialogDescription>
          </DialogHeader>

          {ghnFormLocations ? (
            <AddressForm
              locations={ghnFormLocations}
              forceDefault={addresses.length === 0}
              onSubmit={handleCreateAddress}
              onCancel={() => setIsAddingNew(false)}
            />
          ) : (
            <div className="py-8 flex justify-center text-text-secondary text-sm">
              <Icon name="progress_activity" className="animate-spin text-xl mr-2" />
              <span>Loading GHN provinces and districts...</span>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dialog Edit / Upgrade Address to GHN */}
      <Dialog open={Boolean(editingAddress)} onOpenChange={(open) => !open && setEditingAddress(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Update Delivery Address (GHN)</DialogTitle>
            <DialogDescription>
              Choose the GHN province, district, and ward for this address to calculate shipping fees.
            </DialogDescription>
          </DialogHeader>

          {ghnFormLocations && editingAddress ? (
            <AddressForm
              locations={ghnFormLocations}
              address={editingAddress}
              onSubmit={handleUpdateAddress}
              onCancel={() => setEditingAddress(null)}
            />
          ) : (
            <div className="py-8 flex justify-center text-text-secondary text-sm">
              <Icon name="progress_activity" className="animate-spin text-xl mr-2" />
              <span>Loading GHN provinces and districts...</span>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
