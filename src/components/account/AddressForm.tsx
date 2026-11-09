import { useEffect, useState } from 'react'
import { ErrorMessage, Field, Form, Formik, useField, useFormikContext, type FormikHelpers } from 'formik'
import * as Yup from 'yup'
import { shippingApi, toApiError } from '@/api'
import FormField from '@/components/common/FormField'
import Icon from '@/components/common/Icon'
import SearchableSelect from '@/components/common/SearchableSelect'
import { Button } from '@/components/ui/button'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import type { Address, AddressBody, ShippingLocation } from '@/types'
import { isShippableAddress } from '@/utils/address'

type Values = Pick<
  AddressBody,
  'recipientName' | 'recipientPhone' | 'provinceCode' | 'wardCode' | 'addressLine' | 'isDefault'
>

// Luật giống CreateAddressDto của BE: đủ các trường, SĐT đúng 10 chữ số; Tỉnh → Phường theo GHN 2 cấp
const schema = Yup.object({
  recipientName: Yup.string().trim().required('Please enter the recipient name').max(150),
  recipientPhone: Yup.string()
    .trim()
    .required('Please enter a phone number')
    .matches(/^(03|05|07|08|09)\d{8}$/, 'Phone number must start with 03, 05, 07, 08, or 09 (10 digits)'),
  provinceCode: Yup.string().required('Please choose a province / city'),
  wardCode: Yup.string().required('Please choose a ward / commune'),
  addressLine: Yup.string().trim().required('Please enter the house number and street'),
})

interface AddressFormProps {
  /** Có thì đang sửa địa chỉ này, không có thì thêm mới */
  address?: Address
  /** Địa chỉ đầu tiên luôn là mặc định: ẩn ô "đặt làm mặc định" */
  forceDefault?: boolean
  onSubmit: (body: AddressBody) => Promise<unknown>
  onCancel: () => void
}

// Form địa chỉ nhận hàng theo GHN 2 cấp (Tỉnh → Phường, sau sáp nhập, BE ee83576). Luôn lưu addressScheme "ghn_v3".
// Sửa địa chỉ cũ 3 cấp thì giữ tên / SĐT / số nhà, để trống Tỉnh / Phường cho người dùng chọn lại (BE bắt gửi lại cả 2).
// Dùng chung ở sổ địa chỉ (Profile) và Checkout.
export default function AddressForm({ address, forceDefault, onSubmit, onCancel }: AddressFormProps) {
  const { showToast } = useToast()
  const provinces = useAsync(() => shippingApi.getNewProvinces(), [])
  const upgrading = Boolean(address && !isShippableAddress(address))
  const initial: Values = {
    recipientName: address?.recipientName ?? '',
    recipientPhone: address?.recipientPhone ?? '',
    provinceCode: address && !upgrading ? address.provinceCode : '',
    wardCode: address && !upgrading ? address.wardCode : '',
    addressLine: address?.addressLine ?? '',
    isDefault: address ? address.isDefault : Boolean(forceDefault),
  }

  const submit = async (values: Values, { setErrors }: FormikHelpers<Values>) => {
    try {
      await onSubmit({
        addressScheme: 'ghn_v3',
        recipientName: values.recipientName.trim(),
        recipientPhone: values.recipientPhone.trim(),
        provinceCode: values.provinceCode,
        wardCode: values.wardCode,
        addressLine: values.addressLine.trim(),
        isDefault: Boolean(forceDefault) || values.isDefault,
      })
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      else showToast({ type: 'error', title: 'Could not save the address', message: error.message })
    }
  }

  return (
    <Formik initialValues={initial} validationSchema={schema} onSubmit={submit}>
      {({ isSubmitting }) => (
        <Form className="flex flex-col gap-4" noValidate>
          {upgrading && (
            <p
              role="note"
              className="m-0 flex items-start gap-2 rounded border border-amber/40 bg-amber/10 p-3 text-xs text-ink"
            >
              <Icon name="info" className="text-[18px] text-amber-on-white" />
              Vietnam now uses province and ward only (no district). Please choose the province and ward of this address
              again so it can be used for delivery.
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField name="recipientName" label="Recipient name" required autoComplete="name" />
            <FormField
              name="recipientPhone"
              label="Phone number"
              required
              inputMode="tel"
              autoComplete="tel"
              placeholder="0912345678"
            />
          </div>
          <LocationFields
            provinces={provinces.data}
            provincesError={Boolean(provinces.error)}
            onRetry={provinces.reload}
          />
          <FormField
            name="addressLine"
            label="House number, street"
            required
            autoComplete="street-address"
            placeholder="1 Vo Van Ngan"
          />
          {!forceDefault && !address?.isDefault && (
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Field type="checkbox" name="isDefault" className="size-4 accent-[var(--color-action)]" />
              Set as default address
            </label>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" disabled={isSubmitting} onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : address ? 'Save address' : 'Add address'}
            </Button>
          </div>
        </Form>
      )}
    </Formik>
  )
}

// Phường của 1 tỉnh chỉ tải khi chọn tỉnh đó, nhớ lại để đổi qua đổi lại không gọi lại API
const wardCache = new Map<string, Promise<ShippingLocation[]>>()
const loadWards = (provinceCode: string) => {
  let promise = wardCache.get(provinceCode)
  if (!promise) {
    promise = shippingApi.getNewWards(provinceCode).catch((error: unknown) => {
      wardCache.delete(provinceCode)
      throw error
    })
    wardCache.set(provinceCode, promise)
  }
  return promise
}

function LocationFields({
  provinces,
  provincesError,
  onRetry,
}: {
  provinces?: ShippingLocation[]
  provincesError: boolean
  onRetry: () => void
}) {
  const { values, setFieldValue } = useFormikContext<Values>()
  const [wards, setWards] = useState<{ province: string; list: ShippingLocation[] | null; error: boolean }>({
    province: '',
    list: null,
    error: false,
  })

  useEffect(() => {
    if (!values.provinceCode) return
    let active = true
    loadWards(values.provinceCode)
      .then((list) => active && setWards({ province: values.provinceCode, list, error: false }))
      .catch(() => active && setWards({ province: values.provinceCode, list: null, error: true }))
    return () => {
      active = false
    }
  }, [values.provinceCode])

  const wardList = wards.province === values.provinceCode ? wards.list : null
  const loadingWards =
    Boolean(values.provinceCode) && !wardList && !(wards.province === values.provinceCode && wards.error)

  if (provincesError) {
    return (
      <p className="m-0 flex flex-wrap items-center gap-2 text-sm text-danger">
        Could not load the province list.
        <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
          Try again
        </Button>
      </p>
    )
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <LocationSelect
        name="provinceCode"
        label="Province / City"
        options={provinces ?? []}
        placeholder={provinces ? 'Choose…' : 'Loading…'}
        disabled={!provinces}
        onPicked={() => setFieldValue('wardCode', '')}
      />
      <LocationSelect
        name="wardCode"
        label="Ward / Commune"
        options={wardList ?? []}
        placeholder={
          !values.provinceCode
            ? 'Choose a province first'
            : loadingWards
              ? 'Loading…'
              : wards.error
                ? 'Could not load wards'
                : 'Choose…'
        }
        disabled={!wardList}
      />
    </div>
  )
}

interface LocationSelectProps {
  name: 'provinceCode' | 'wardCode'
  label: string
  options: ShippingLocation[]
  placeholder: string
  disabled?: boolean
  onPicked?: () => void
}

// Ô chọn có tìm kiếm (TP.HCM có 168 phường): gõ không dấu để lọc
function LocationSelect({ name, label, options, placeholder, disabled, onPicked }: LocationSelectProps) {
  const [field, meta, helpers] = useField<string>(name)
  const id = `field-${name}`
  const invalid = Boolean(meta.touched && meta.error)
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[13px] font-semibold text-ink">
        {label}
        <span className="text-danger"> *</span>
      </label>
      <SearchableSelect
        id={id}
        options={options}
        value={field.value}
        placeholder={placeholder}
        disabled={disabled}
        invalid={invalid}
        emptyText={
          name === 'wardCode'
            ? 'No ward matches. Wards were merged in 2025, try the new ward name.'
            : 'No province matches'
        }
        onChange={(code) => {
          if (code === field.value) return
          void helpers.setValue(code)
          onPicked?.()
        }}
        onBlur={() => void helpers.setTouched(true)}
      />
      <ErrorMessage name={name}>
        {(message) => <p className="m-0 text-xs font-medium text-danger">{message}</p>}
      </ErrorMessage>
    </div>
  )
}
