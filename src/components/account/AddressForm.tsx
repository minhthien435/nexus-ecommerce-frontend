import { ErrorMessage, Field, Form, Formik, useField, useFormikContext, type FormikHelpers } from 'formik'
import * as Yup from 'yup'
import { toApiError } from '@/api'
import type { LocationOption, Locations } from '@/api/locations'
import FormField from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { useToast } from '@/hooks/useToast'
import type { Address, AddressBody } from '@/types'

const EMPTY: AddressBody = {
  recipientName: '',
  recipientPhone: '',
  provinceCode: '',
  districtCode: '',
  wardCode: '',
  addressLine: '',
  isDefault: false,
}

// Luật giống CreateAddressDto của BE: đủ các trường, SĐT đúng 10 chữ số
const schema = Yup.object({
  recipientName: Yup.string().trim().required('Please enter the recipient name').max(150),
  recipientPhone: Yup.string().trim().required('Please enter a phone number').matches(/^\d{10}$/, 'Phone number must have exactly 10 digits'),
  provinceCode: Yup.string().required('Please choose a province / city'),
  districtCode: Yup.string().required('Please choose a district'),
  wardCode: Yup.string().required('Please choose a ward'),
  addressLine: Yup.string().trim().required('Please enter the house number and street'),
})

interface AddressFormProps {
  locations: Locations
  /** Có thì đang sửa địa chỉ này, không có thì thêm mới */
  address?: Address
  /** Địa chỉ đầu tiên luôn là mặc định: ẩn ô "đặt làm mặc định" */
  forceDefault?: boolean
  onSubmit: (body: AddressBody) => Promise<unknown>
  onCancel: () => void
}

export default function AddressForm({ locations, address, forceDefault, onSubmit, onCancel }: AddressFormProps) {
  const { showToast } = useToast()
  const initial: AddressBody = address ? { ...EMPTY, ...stripId(address) } : { ...EMPTY, isDefault: Boolean(forceDefault) }

  const submit = async (values: AddressBody, { setErrors }: FormikHelpers<AddressBody>) => {
    try {
      await onSubmit({
        ...values,
        recipientName: values.recipientName.trim(),
        recipientPhone: values.recipientPhone.trim(),
        addressLine: values.addressLine.trim(),
        isDefault: forceDefault || values.isDefault,
      })
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      else showToast({ type: 'error', title: 'Could not save the address', message: error.message })
    }
  }

  return (
    <Formik initialValues={initial} validationSchema={schema} onSubmit={submit}>
      {({ isSubmitting, values }) => (
        <Form className="flex flex-col gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField name="recipientName" label="Recipient name" required autoComplete="name" />
            <FormField name="recipientPhone" label="Phone number" required inputMode="tel" autoComplete="tel" placeholder="0912345678" />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <LocationSelect
              name="provinceCode"
              label="Province / City"
              options={locations.provinces}
              resetFields={['districtCode', 'wardCode']}
            />
            <LocationSelect
              name="districtCode"
              label="District"
              options={values.provinceCode ? locations.districtsOf(values.provinceCode) : []}
              resetFields={['wardCode']}
              disabled={!values.provinceCode}
            />
            <LocationSelect
              name="wardCode"
              label="Ward"
              options={values.districtCode ? locations.wardsOf(values.provinceCode, values.districtCode) : []}
              disabled={!values.districtCode}
            />
          </div>
          <FormField name="addressLine" label="House number, street" required autoComplete="street-address" placeholder="1 Vo Van Ngan" />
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

const stripId = (addr: Address): AddressBody => ({
  recipientName: addr.recipientName ?? '',
  recipientPhone: addr.recipientPhone ?? '',
  provinceCode: addr.provinceCode ?? '',
  districtCode: addr.districtCode ?? '',
  wardCode: addr.wardCode ?? '',
  addressLine: addr.addressLine ?? '',
  isDefault: Boolean(addr.isDefault),
})

interface LocationSelectProps {
  name: keyof AddressBody
  label: string
  options: LocationOption[]
  /** Đổi tỉnh thì xoá quận, phường đã chọn (và tương tự với quận) */
  resetFields?: (keyof AddressBody)[]
  disabled?: boolean
}

function LocationSelect({ name, label, options, resetFields = [], disabled }: LocationSelectProps) {
  const [field, meta] = useField<string>(name)
  const { setFieldValue } = useFormikContext<AddressBody>()
  const id = `field-${name}`
  const invalid = Boolean(meta.touched && meta.error)
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-[13px] font-semibold text-ink">
        {label}
        <span className="text-danger"> *</span>
      </label>
      <NativeSelect
        id={id}
        {...field}
        disabled={disabled}
        aria-invalid={invalid}
        onChange={(event) => {
          field.onChange(event)
          resetFields.forEach((f) => setFieldValue(f, ''))
        }}
      >
        <option value="">Choose…</option>
        {options.map((option) => (
          <option key={option.code} value={option.code}>
            {option.name}
          </option>
        ))}
      </NativeSelect>
      <ErrorMessage name={name}>{(message) => <p className="m-0 text-xs font-medium text-danger">{message}</p>}</ErrorMessage>
    </div>
  )
}
