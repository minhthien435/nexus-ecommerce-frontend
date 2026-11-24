import { useTranslation } from 'react-i18next'
import { useEffect, useState } from 'react'
import { ErrorMessage, Field, Form, Formik, useField, useFormikContext, type FormikHelpers } from 'formik'
import type { TFunction } from 'i18next'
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
const schemaFor = (t: TFunction<'account'>) =>
  Yup.object({
  recipientName: Yup.string().trim().required(t('addressForm.nameRequired')).max(150),
  recipientPhone: Yup.string()
    .trim()
    .required(t('addressForm.phoneRequired'))
    .matches(/^(03|05|07|08|09)\d{8}$/, t('addressForm.phoneFormat')),
  provinceCode: Yup.string().required(t('addressForm.provinceRequired')),
  wardCode: Yup.string().required(t('addressForm.wardRequired')),
  addressLine: Yup.string().trim().required(t('addressForm.addressLineRequired')),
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
  const { t } = useTranslation('account')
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
      else showToast({ type: 'error', title: t('addressForm.saveFailed'), message: error.message })
    }
  }

  return (
    <Formik initialValues={initial} validationSchema={schemaFor(t)} onSubmit={submit}>
      {({ isSubmitting }) => (
        <Form className="flex flex-col gap-4" noValidate>
          {upgrading && (
            <p
              role="note"
              className="m-0 flex items-start gap-2 rounded border border-amber/40 bg-amber/10 p-3 text-xs text-ink"
            >
              <Icon name="info" className="text-[18px] text-amber-on-white" />
              {t('addressForm.upgradeNote')}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField name="recipientName" label={t('addressForm.recipientName')} required autoComplete="name" />
            <FormField
              name="recipientPhone"
              label={t('addressForm.phone')}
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
            label={t('addressForm.addressLine')}
            required
            autoComplete="street-address"
            placeholder={t('addressForm.addressLinePlaceholder')}
          />
          {!forceDefault && !address?.isDefault && (
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Field type="checkbox" name="isDefault" className="size-4 accent-[var(--color-action)]" />
              {t('addressForm.setDefault')}
            </label>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" disabled={isSubmitting} onClick={onCancel}>
              {t('actions.cancel', { ns: 'common' })}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? t('actions.saving', { ns: 'common' }) : address ? t('addressForm.save') : t('addressForm.add')}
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
  const { t } = useTranslation('account')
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
        {t('addressForm.provincesFailed')}
        <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
          {t('actions.retry', { ns: 'common' })}
        </Button>
      </p>
    )
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <LocationSelect
        name="provinceCode"
        label={t('addressForm.province')}
        options={provinces ?? []}
        placeholder={provinces ? t('actions.choose', { ns: 'common' }) : t('actions.loading', { ns: 'common' })}
        disabled={!provinces}
        onPicked={() => setFieldValue('wardCode', '')}
      />
      <LocationSelect
        name="wardCode"
        label={t('addressForm.ward')}
        options={wardList ?? []}
        placeholder={
          !values.provinceCode
            ? t('addressForm.provinceFirst')
            : loadingWards
              ? t('actions.loading', { ns: 'common' })
              : wards.error
                ? t('addressForm.wardsFailed')
                : t('actions.choose', { ns: 'common' })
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
  const { t } = useTranslation('account')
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
            ? t('addressForm.noWard')
            : t('addressForm.noProvince')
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
