import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Formik, Form, Field, ErrorMessage, type FormikHelpers } from 'formik'
import * as Yup from 'yup'
import { GoogleLogin } from '@react-oauth/google'
import { authApi, toApiError } from '@/api'
import { useAuth } from '@/hooks/useAuth'
import { useAuthModal } from '@/hooks/useAuthModal'
import { useLanguage } from '@/hooks/useLanguage'
import { useToast } from '@/hooks/useToast'
import { getEmailDomainError } from '@/utils/validators'
import type { User } from '@/types'
import EmailSuggestions from '@/components/common/EmailSuggestions'

interface RegisterValues {
  username: string
  fullName: string
  email: string
  phoneNumber: string
  password: string
  confirmPassword: string
}

export default function ModalRegisterForm({ onSuccess }: { onSuccess?: (user: User) => void }) {
  const { t } = useTranslation('auth')
  const { language } = useLanguage()
  const { loginWithGoogle } = useAuth()
  const { setView, updateAuthData } = useAuthModal()
  const { showToast } = useToast()
  const [apiError, setApiError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const handleGoogleSuccess = async (credentialResponse: { credential?: string }) => {
    if (!credentialResponse.credential) return
    setApiError(null)
    try {
      const user = await loginWithGoogle(credentialResponse.credential)
      if (onSuccess) onSuccess(user)
    } catch (e) {
      const error = toApiError(e)
      setApiError(error?.message || t('errors.googleFailed'))
    }
  }

  const validationSchema = Yup.object().shape({
    username: Yup.string().trim().required(t('validation.usernameRequired')),
    fullName: Yup.string()
      .trim()
      .min(2, t('validation.fullNameMin'))
      .required(t('validation.fullNameRequired')),
    email: Yup.string()
      .trim()
      .email(t('validation.emailInvalid'))
      .test('valid-email-domain', function (val) {
        const err = getEmailDomainError(val, language)
        if (err) return this.createError({ message: err })
        return true
      })
      .required(t('validation.enterEmail')),
    phoneNumber: Yup.string()
      .matches(/^(0|\+84)(3|5|7|8|9)\d{8}$/, t('validation.phoneInvalid'))
      .required(t('validation.phoneRequired')),
    password: Yup.string()
      .min(6, t('validation.passwordMin6'))
      .required(t('validation.enterPassword')),
    confirmPassword: Yup.string()
      .oneOf([Yup.ref('password')], t('validation.passwordsMismatch'))
      .required(t('validation.confirmPasswordRequired')),
  })

  const initialValues: RegisterValues = {
    username: '',
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
    confirmPassword: '',
  }

  const handleSubmit = async (values: RegisterValues, { setSubmitting, setErrors }: FormikHelpers<RegisterValues>) => {
    setApiError(null)
    try {
      await authApi.register({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        phoneNumber: values.phoneNumber.trim(),
        password: values.password,
        confirmPassword: values.confirmPassword,
      })
      showToast({
        type: 'success',
        title: t('register.modalToastTitle'),
        message: t('register.modalToastMessage'),
      })
      // Không tự đăng nhập: BE bắt buộc captcha khi đăng nhập. Chuyển sang màn đăng nhập, điền sẵn email.
      updateAuthData({ email: values.email.trim() })
      setView('login')
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setApiError(error?.message || t('errors.registrationFailed'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="w-full">
      <div className="mb-5 text-center">
        <h2 className="text-2xl font-bold tracking-tight text-text">{t('register.modalTitle')}</h2>
        <p className="mt-1 text-xs sm:text-sm text-text-secondary">
          {t('register.modalSubtitle')}
        </p>
      </div>

      {apiError && (
        <div
          role="alert"
          aria-live="polite"
          className="mb-4 flex items-start gap-2.5 rounded border border-danger/25 bg-danger/5 px-3 py-2.5 text-sm leading-5 text-danger"
        >
          <svg className="mt-px size-[18px] shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
              clipRule="evenodd"
            />
          </svg>
          <p className="m-0 flex-1 font-medium">{apiError}</p>
        </div>
      )}

      <Formik
        initialValues={initialValues}
        validationSchema={validationSchema}
        onSubmit={handleSubmit}
      >
        {({ isSubmitting, touched, errors, values, setFieldValue }) => (
          <Form className="space-y-3.5" noValidate>
            {/* Row 1: USERNAME & FULL NAME */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="reg-username" className="block text-xs font-semibold tracking-wider text-text-secondary uppercase mb-1.5">
                  {t('register.usernameLabel')}
                </label>
                <div className="relative">
                  <svg
                    className="text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  <Field
                    type="text"
                    id="reg-username"
                    name="username"
                    className={`w-full h-11 pl-10 pr-3.5 border rounded-xl text-sm bg-surface text-text placeholder:text-text-secondary/50 transition-all outline-hidden focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                      touched.username && errors.username ? 'border-danger' : 'border-border'
                    }`}
                    placeholder={t('register.usernamePlaceholder')}
                  />
                </div>
                <ErrorMessage name="username" component="div" className="mt-1 text-xs text-danger font-medium" />
              </div>

              <div>
                <label htmlFor="reg-fullName" className="block text-xs font-semibold tracking-wider text-text-secondary uppercase mb-1.5">
                  {t('register.fullNameUpper')}
                </label>
                <div className="relative">
                  <svg
                    className="text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="4 7 4 4 20 4 20 7" />
                    <line x1="9" y1="20" x2="15" y2="20" />
                    <line x1="12" y1="4" x2="12" y2="20" />
                  </svg>
                  <Field
                    type="text"
                    id="reg-fullName"
                    name="fullName"
                    className={`w-full h-11 pl-10 pr-3.5 border rounded-xl text-sm bg-surface text-text placeholder:text-text-secondary/50 transition-all outline-hidden focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                      touched.fullName && errors.fullName ? 'border-danger' : 'border-border'
                    }`}
                    placeholder={t('register.fullNameModalPlaceholder')}
                  />
                </div>
                <ErrorMessage name="fullName" component="div" className="mt-1 text-xs text-danger font-medium" />
              </div>
            </div>

            {/* Row 2: EMAIL & PHONE NUMBER */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold tracking-wider text-text-secondary uppercase mb-1.5">
                  {t('register.emailUpper')}
                </label>
                <div className="relative">
                  <svg
                    className="text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                  <Field
                    type="email"
                    id="reg-email"
                    name="email"
                    className={`w-full h-11 pl-10 pr-3.5 border rounded-xl text-sm bg-surface text-text placeholder:text-text-secondary/50 transition-all outline-hidden focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                      touched.email && errors.email ? 'border-danger' : 'border-border'
                    }`}
                    placeholder={t('register.emailModalPlaceholder')}
                  />
                </div>
                <EmailSuggestions
                  value={values.email}
                  onChange={(val) => setFieldValue('email', val)}
                  lang={language}
                />
                <ErrorMessage name="email" component="div" className="mt-1 text-xs text-danger font-medium" />
              </div>

              <div>
                <label htmlFor="reg-phoneNumber" className="block text-xs font-semibold tracking-wider text-text-secondary uppercase mb-1.5">
                  {t('register.phoneUpper')}
                </label>
                <div className="relative">
                  <svg
                    className="text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <Field
                    type="tel"
                    id="reg-phoneNumber"
                    name="phoneNumber"
                    className={`w-full h-11 pl-10 pr-3.5 border rounded-xl text-sm bg-surface text-text placeholder:text-text-secondary/50 transition-all outline-hidden focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                      touched.phoneNumber && errors.phoneNumber ? 'border-danger' : 'border-border'
                    }`}
                    placeholder={t('register.phoneModalPlaceholder')}
                  />
                </div>
                <ErrorMessage name="phoneNumber" component="div" className="mt-1 text-xs text-danger font-medium" />
              </div>
            </div>

            {/* Row 3: PASSWORD & CONFIRM PASSWORD */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="reg-password" className="block text-xs font-semibold tracking-wider text-text-secondary uppercase mb-1.5">
                  {t('register.passwordUpper')}
                </label>
                <div className="relative">
                  <svg
                    className="text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <Field
                    type={showPassword ? 'text' : 'password'}
                    id="reg-password"
                    name="password"
                    className={`w-full h-11 pl-10 pr-10 border rounded-xl text-sm bg-surface text-text placeholder:text-text-secondary/50 transition-all outline-hidden focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                      touched.password && errors.password ? 'border-danger' : 'border-border'
                    }`}
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text cursor-pointer p-1 bg-transparent border-0 flex items-center justify-center"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? t('common.hidePassword') : t('common.showPassword')}
                  >
                    {showPassword ? (
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
                <ErrorMessage name="password" component="div" className="mt-1 text-xs text-danger font-medium" />
              </div>

              <div>
                <label htmlFor="reg-confirmPassword" className="block text-xs font-semibold tracking-wider text-text-secondary uppercase mb-1.5">
                  {t('register.confirmPasswordUpper')}
                </label>
                <div className="relative">
                  <svg
                    className="text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <Field
                    type={showConfirmPassword ? 'text' : 'password'}
                    id="reg-confirmPassword"
                    name="confirmPassword"
                    className={`w-full h-11 pl-10 pr-10 border rounded-xl text-sm bg-surface text-text placeholder:text-text-secondary/50 transition-all outline-hidden focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                      touched.confirmPassword && errors.confirmPassword ? 'border-danger' : 'border-border'
                    }`}
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text cursor-pointer p-1 bg-transparent border-0 flex items-center justify-center"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? t('common.hidePassword') : t('common.showPassword')}
                  >
                    {showConfirmPassword ? (
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
                <ErrorMessage name="confirmPassword" component="div" className="mt-1 text-xs text-danger font-medium" />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="w-full h-11 sm:h-12 bg-action hover:bg-action-hover text-white font-bold text-sm tracking-wider uppercase rounded-xl shadow-xs cursor-pointer mt-3 transition-colors flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed"
              disabled={isSubmitting}
            >
              {isSubmitting ? t('register.submitting') : t('register.submitUpper')}
            </button>
          </Form>
        )}
      </Formik>

      {/* OR Divider */}
      <div className="relative my-4 flex items-center justify-center">
        <div className="border-t border-border w-full" />
        <span className="bg-surface px-3 text-[11px] font-semibold tracking-wider text-text-secondary uppercase absolute">
          {t('common.or')}
        </span>
      </div>

      {/* Google OAuth Login Button */}
      <div className="flex justify-center w-full [&>div]:w-full [&_iframe]:!w-full [&_iframe]:!max-w-full">
        <GoogleLogin
          onSuccess={handleGoogleSuccess}
          onError={() => setApiError(t('errors.googleSignInFailed'))}
          shape="pill"
          theme="outline"
          width="100%"
        />
      </div>

      {/* Footer: Login Link */}
      <div className="mt-5 pt-4 border-t border-border/60 text-center text-xs sm:text-sm text-text-secondary">
        {t('register.haveAccount')}{' '}
        <button
          type="button"
          onClick={() => setView('login')}
          className="text-brand font-semibold hover:underline cursor-pointer ml-1 bg-transparent border-0 p-0"
        >
          {t('register.loginNow')}
        </button>
      </div>
    </div>
  )
}
