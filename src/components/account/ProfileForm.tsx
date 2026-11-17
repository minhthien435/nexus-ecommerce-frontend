import { Form, Formik, type FormikHelpers } from 'formik'
import * as Yup from 'yup'
import { toApiError, usersApi } from '@/api'
import FormField from '@/components/common/FormField'
import ImageField from '@/components/common/ImageField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PROFILE_COMPLETION_REWARD_POINTS } from '@/constants/business'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import type { UpdateProfileBody, User } from '@/types'
import { IMAGE_LINK_MESSAGE, isImageLink } from '@/utils/imageLink'

interface ProfileValues {
  fullName: string
  phone: string
  avatarUrl: string
}

// Luật giống UpdateProfileDto của BE: tên 1–150 ký tự, SĐT đúng 10 chữ số, ảnh là link http(s).
// Ảnh chỉ kiểm tra khi người dùng sửa (ảnh cũ có thể là đường dẫn nội bộ).
const schemaFor = (initial: ProfileValues) =>
  Yup.object({
    fullName: Yup.string().trim().required('Please enter your full name').max(150, 'Full name must be at most 150 characters'),
    phone: Yup.string().trim().matches(/^\d{10}$/, { message: 'Phone number must have exactly 10 digits', excludeEmptyString: true }),
    avatarUrl: Yup.string()
      .trim()
      .test('length', 'Up to 2,048 characters', (value) => !value || value.startsWith('data:') || value.length <= 2048)
      .test('url', IMAGE_LINK_MESSAGE, (value) => !value || value === initial.avatarUrl || isImageLink(value)),
  })

// PATCH chỉ gửi trường đã đổi; ô để trống thì gửi null (xoá SĐT / ảnh)
function changedFields(values: ProfileValues, initial: ProfileValues): UpdateProfileBody {
  const body: UpdateProfileBody = {}
  if (values.fullName.trim() !== initial.fullName) body.fullName = values.fullName.trim()
  if (values.phone.trim() !== initial.phone) body.phone = values.phone.trim() || null
  if (values.avatarUrl.trim() !== initial.avatarUrl) body.avatarUrl = values.avatarUrl.trim() || null
  return body
}

// Sửa hồ sơ (PATCH /users/profile). BE trả lại hồ sơ mới: cập nhật luôn user (header đổi tên ngay), khỏi gọi /auth/me.
export default function ProfileForm({ user }: { user: User }) {
  const { updateUser } = useAuth()
  const { showToast } = useToast()
  const initial: ProfileValues = { fullName: user.fullName ?? '', phone: user.phoneNumber ?? '', avatarUrl: user.avatarUrl ?? '' }

  const submit = async (values: ProfileValues, { setErrors, resetForm }: FormikHelpers<ProfileValues>) => {
    const body = changedFields(values, initial)
    if (Object.keys(body).length === 0) return
    try {
      const fresh = await usersApi.updateProfile(body)
      const justRewarded = user.profileCompletionRewarded === false && fresh.profileCompletionRewarded === true
      // Lọc bỏ field undefined (vd BE PublicProfile không trả reputationScore) để không ghi đè mất điểm hiện có
      const definedChanges = Object.fromEntries(
        Object.entries(fresh).filter(([, value]) => value !== undefined),
      ) as Partial<User>
      if (justRewarded && definedChanges.reputationScore === undefined && typeof user.reputationScore === 'number') {
        definedChanges.reputationScore = Math.min(100, user.reputationScore + PROFILE_COMPLETION_REWARD_POINTS)
      }
      updateUser(definedChanges)
      resetForm({ values: { fullName: fresh.fullName, phone: fresh.phoneNumber ?? '', avatarUrl: fresh.avatarUrl ?? '' } })
      showToast(
        justRewarded
          ? {
              type: 'success',
              title: 'Profile completed!',
              message: `You earned +${PROFILE_COMPLETION_REWARD_POINTS} reputation points.`,
            }
          : { type: 'success', title: 'Profile updated' },
      )
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      else showToast({ type: 'error', title: 'Could not update your profile', message: error.message })
    }
  }

  return (
    <Formik initialValues={initial} validationSchema={schemaFor(initial)} onSubmit={submit} enableReinitialize>
      {({ isSubmitting, dirty, resetForm }) => (
        <Form className="flex flex-col gap-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField name="fullName" label="Full name" required autoComplete="name" />
            <div className="flex flex-col gap-1">
              <label htmlFor="profile-email" className="text-[13px] font-semibold text-ink">
                Email
              </label>
              <Input id="profile-email" value={user.email} disabled readOnly />
              <p className="m-0 text-xs text-muted">Email cannot be changed.</p>
            </div>
            <FormField name="phone" label="Phone number" inputMode="tel" autoComplete="tel" placeholder="0912345678" hint="10 digits, used for delivery calls." />
          </div>
          <ImageField name="avatarUrl" label="Avatar" shape="round" folder="avatars" hint="Square photo, JPG, PNG, WebP or GIF up to 5 MB." />
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="secondary" disabled={!dirty || isSubmitting} onClick={() => resetForm()}>
              Discard changes
            </Button>
            <Button type="submit" disabled={!dirty || isSubmitting}>
              {isSubmitting ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        </Form>
      )}
    </Formik>
  )
}
