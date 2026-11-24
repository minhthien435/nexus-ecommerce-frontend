import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Formik, Form, Field, ErrorMessage, type FormikHelpers } from 'formik'
import * as Yup from 'yup'
import { authApi, toApiError } from '@/api'
import { useAuthModal } from '@/hooks/useAuthModal'
import { useLanguage } from '@/hooks/useLanguage'
import { useToast } from '@/hooks/useToast'
import { useCountdown } from '@/hooks/useCountdown'
import { getEmailDomainError, PATTERNS } from '@/utils/validators'
import EmailSuggestions from '@/components/common/EmailSuggestions'

const RESEND_COOLDOWN_SECONDS = 60

interface EmailStepValues {
  email: string
}

interface ResetStepValues {
  otp: string
  newPassword: string
  confirmPassword: string
}

export default function ModalForgotPassword() {
  const { t } = useTranslation('auth')
  const { language } = useLanguage()
  const { view, setView, authData, updateAuthData } = useAuthModal()
  const { showToast } = useToast()

  const [alertError, setAlertError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [resendEndTime, setResendEndTime] = useState<number | null>(null)
  const [isResending, setIsResending] = useState(false)

  const email = authData.email || ''
  const resetToken = authData.resetToken || ''
  const resendRemaining = useCountdown(resendEndTime)

  const isStep2 = view === 'verify-otp' || view === 'reset-password'

  // Step 1: Submit email
  const handleEmailSubmit = async (
    values: EmailStepValues,
    { setSubmitting, setErrors }: FormikHelpers<EmailStepValues>
  ) => {
    setAlertError(null)
    try {
      const trimmedEmail = values.email.trim()
      const res = await authApi.forgotPassword({ email: trimmedEmail })
      const now = Date.now()
      setResendEndTime(now + RESEND_COOLDOWN_SECONDS * 1000)

      updateAuthData({ email: res?.email || trimmedEmail })
      setView('verify-otp')
      showToast({
        type: 'success',
        icon: 'mail',
        title: t('forgot.codeSentTitle'),
        message: t('forgot.codeSentMessage'),
      })
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setAlertError(error?.message || t('errors.sendCodeError'))
      }
    } finally {
      setSubmitting(false)
    }
  }

  // Resend OTP code
  const handleResendOtp = async () => {
    if (!email || resendRemaining > 0 || isResending) return
    setIsResending(true)
    setAlertError(null)
    try {
      await authApi.forgotPassword({ email })
      const now = Date.now()
      setResendEndTime(now + RESEND_COOLDOWN_SECONDS * 1000)
      showToast({
        type: 'success',
        icon: 'mail',
        title: t('forgot.newCodeSentTitle'),
        message: t('forgot.newCodeSentMessage'),
      })
    } catch (e) {
      const error = toApiError(e)
      setAlertError(error?.message || t('errors.resendCodeError'))
    } finally {
      setIsResending(false)
    }
  }

  // Step 2: Verify code + Reset Password (matches Screenshot 4)
  const handleResetSubmit = async (
    values: ResetStepValues,
    { setSubmitting }: FormikHelpers<ResetStepValues>
  ) => {
    setAlertError(null)
    try {
      let activeToken = resetToken
      if (!activeToken) {
        if (!email) {
          setAlertError(t('errors.missingEmailStep1'))
          return
        }
        const verifyRes = await authApi.verifyResetOtp({
          email,
          otp: values.otp.trim(),
        })
        activeToken = verifyRes.resetToken
        updateAuthData({ resetToken: activeToken })
      }

      await authApi.resetPassword({
        resetToken: activeToken,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      })

      showToast({
        type: 'success',
        title: t('forgot.passwordUpdatedTitle'),
        message: t('forgot.passwordUpdatedMessage'),
      })
      setView('login')
    } catch (e) {
      const error = toApiError(e)
      setAlertError(error?.message || t('errors.verifyFailed'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="w-full">
      {/* STEP 1: FORGOT PASSWORD */}
      {!isStep2 && (
        <>
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight text-text">{t('forgot.modalTitle')}</h2>
            <p className="mt-1 text-xs sm:text-sm text-text-secondary">
              {t('forgot.modalSubtitle')}
            </p>
          </div>

          {/* Stepper: (1) Active ──── (2) Inactive */}
          <div className="flex items-center justify-center gap-3 my-5">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-white text-xs font-bold shadow-xs">
              1
            </div>
            <div className="h-[2px] w-12 sm:w-16 rounded-full bg-border" />
            <div className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold border border-border text-text-secondary bg-surface-secondary/40">
              2
            </div>
          </div>

          {/* Alert Error Box */}
          {alertError && (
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
              <p className="m-0 flex-1 font-medium">{alertError}</p>
            </div>
          )}

          <Formik
            initialValues={{ email: email || '' }}
            validationSchema={Yup.object().shape({
              email: Yup.string()
                .trim()
                .email(t('validation.emailInvalid'))
                .test('valid-email-domain', function (val) {
                  const err = getEmailDomainError(val, language)
                  if (err) return this.createError({ message: err })
                  return true
                })
                .required(t('validation.emailRequired')),
            })}
            onSubmit={handleEmailSubmit}
          >
            {({ isSubmitting, touched, errors, values, setFieldValue }) => (
              <Form className="space-y-4" noValidate>
                <div>
                  <label htmlFor="fp-registered-email" className="block text-xs font-semibold tracking-wider text-text-secondary uppercase mb-1.5">
                    {t('forgot.registeredEmailUpper')}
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
                      id="fp-registered-email"
                      name="email"
                      autoComplete="email"
                      className={`w-full h-11 pl-10 pr-3.5 border rounded-xl text-sm bg-surface text-text placeholder:text-text-secondary/50 transition-all outline-hidden focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                        touched.email && errors.email ? 'border-danger' : 'border-border'
                      }`}
                      placeholder={t('forgot.emailModalPlaceholder')}
                    />
                  </div>
                  <EmailSuggestions
                    value={values.email}
                    onChange={(val) => setFieldValue('email', val)}
                    lang={language}
                  />
                  <ErrorMessage name="email" component="div" className="mt-1 text-xs text-danger font-medium" />
                </div>

                {/* Big Orange Send Code Button */}
                <button
                  type="submit"
                  className="w-full h-11 sm:h-12 bg-action hover:bg-action-hover text-white font-bold text-sm tracking-wider uppercase rounded-xl shadow-xs cursor-pointer mt-2 transition-colors flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? t('forgot.sendingCodeUpper') : t('forgot.sendCodeUpper')}
                </button>
              </Form>
            )}
          </Formik>

          {/* Divider Line */}
          <div className="mt-5 pt-4 border-t border-border/60 text-center text-xs sm:text-sm text-text-secondary">
            {t('forgot.remember')}{' '}
            <button
              type="button"
              onClick={() => setView('login')}
              className="text-brand font-semibold hover:underline cursor-pointer ml-1 bg-transparent border-0 p-0"
            >
              {t('forgot.loginNow')}
            </button>
          </div>
        </>
      )}

      {/* STEP 2: RESET PASSWORD */}
      {isStep2 && (
        <>
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight text-text">{t('forgot.resetTitle')}</h2>
            <p className="mt-1 text-xs sm:text-sm text-text-secondary">
              {t('forgot.modalResetSubtitlePrefix')}{' '}
              <span className="font-medium text-text">{email || t('forgot.yourEmail')}</span> · {t('forgot.validFor15m')}
            </p>
          </div>

          {/* Stepper: (1) Active ──── (2) Active */}
          <div className="flex items-center justify-center gap-3 my-5">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-white text-xs font-bold shadow-xs">
              1
            </div>
            <div className="h-[2px] w-12 sm:w-16 rounded-full bg-brand" />
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-white text-xs font-bold shadow-xs">
              2
            </div>
          </div>

          {/* Alert Error Box */}
          {alertError && (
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
              <div className="flex-1">
                <p className="m-0 font-medium">{alertError}</p>
                {email && (
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={resendRemaining > 0 || isResending}
                    className="mt-1 text-xs font-semibold underline hover:no-underline cursor-pointer disabled:opacity-50"
                  >
                    {resendRemaining > 0
                      ? t('forgot.resendCodeIn', { seconds: resendRemaining })
                      : t('forgot.resendVerificationCode')}
                  </button>
                )}
              </div>
            </div>
          )}

          <Formik
            initialValues={{
              otp: '',
              newPassword: '',
              confirmPassword: '',
            }}
            validationSchema={Yup.object().shape({
              otp: Yup.string()
                .trim()
                .matches(PATTERNS.otp, t('validation.verificationCodeDigits'))
                .required(t('validation.verificationCodeRequired')),
              // BR-01: cùng quy tắc mật khẩu với đăng ký và Backend
              newPassword: Yup.string()
                .matches(PATTERNS.password, t('validation.passwordStrongLong'))
                .required(t('validation.newPasswordFieldRequired')),
              confirmPassword: Yup.string()
                .oneOf([Yup.ref('newPassword')], t('validation.passwordsMismatch'))
                .required(t('validation.confirmNewPasswordRequired')),
            })}
            onSubmit={handleResetSubmit}
          >
            {({ isSubmitting, touched, errors }) => (
              <Form className="space-y-3.5" noValidate>
                {/* Field 1: VERIFICATION CODE with Key icon */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="rp-otp" className="text-xs font-semibold tracking-wider text-text-secondary uppercase">
                      {t('forgot.verificationCodeUpper')}
                    </label>
                    {email && (
                      <button
                        type="button"
                        onClick={handleResendOtp}
                        disabled={resendRemaining > 0 || isResending}
                        className="text-xs font-medium text-brand hover:underline cursor-pointer bg-transparent border-0 p-0 disabled:opacity-50"
                      >
                        {resendRemaining > 0 ? t('forgot.resendIn', { seconds: resendRemaining }) : t('forgot.resendCode')}
                      </button>
                    )}
                  </div>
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
                      <circle cx="7.5" cy="15.5" r="4.5" />
                      <path d="m21 3-9.5 9.5" />
                      <path d="m15.5 7.5 3 3" />
                      <path d="m18 5 2 2" />
                    </svg>
                    <Field
                      type="text"
                      id="rp-otp"
                      name="otp"
                      autoComplete="one-time-code"
                      className={`w-full h-11 pl-10 pr-3.5 border rounded-xl text-sm bg-surface text-text placeholder:text-text-secondary/50 transition-all outline-hidden focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                        touched.otp && errors.otp ? 'border-danger' : 'border-border'
                      }`}
                      placeholder={t('forgot.verificationCodePlaceholder')}
                    />
                  </div>
                  <ErrorMessage name="otp" component="div" className="mt-1 text-xs text-danger font-medium" />
                </div>

                {/* Field 2: NEW PASSWORD with Lock icon & Eye toggle */}
                <div>
                  <label htmlFor="rp-newPassword" className="block text-xs font-semibold tracking-wider text-text-secondary uppercase mb-1.5">
                    {t('forgot.newPasswordUpper')}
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
                      id="rp-newPassword"
                      name="newPassword"
                      autoComplete="new-password"
                      className={`w-full h-11 pl-10 pr-10 border rounded-xl text-sm bg-surface text-text placeholder:text-text-secondary/50 transition-all outline-hidden focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                        touched.newPassword && errors.newPassword ? 'border-danger' : 'border-border'
                      }`}
                      placeholder={t('forgot.newPasswordModalPlaceholder')}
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
                  <ErrorMessage name="newPassword" component="div" className="mt-1 text-xs text-danger font-medium" />
                </div>

                {/* Field 3: CONFIRM PASSWORD with Lock icon */}
                <div>
                  <label htmlFor="rp-confirmPassword" className="block text-xs font-semibold tracking-wider text-text-secondary uppercase mb-1.5">
                    {t('forgot.confirmPasswordUpper')}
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
                      id="rp-confirmPassword"
                      name="confirmPassword"
                      autoComplete="new-password"
                      className={`w-full h-11 pl-10 pr-10 border rounded-xl text-sm bg-surface text-text placeholder:text-text-secondary/50 transition-all outline-hidden focus:ring-2 focus:ring-brand/20 focus:border-brand ${
                        touched.confirmPassword && errors.confirmPassword ? 'border-danger' : 'border-border'
                      }`}
                      placeholder={t('forgot.reenterNewPasswordPlaceholder')}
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

                {/* Big Orange RESET PASSWORD Button */}
                <button
                  type="submit"
                  className="w-full h-11 sm:h-12 bg-action hover:bg-action-hover text-white font-bold text-sm tracking-wider uppercase rounded-xl shadow-xs cursor-pointer mt-3 transition-colors flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? t('forgot.resettingUpper') : t('forgot.resetBtnUpper')}
                </button>

                {/* Back to Email button */}
                <button
                  type="button"
                  onClick={() => {
                    setAlertError(null)
                    setView('forgot-password')
                  }}
                  disabled={isSubmitting}
                  className="group w-full h-11 sm:h-12 border border-border hover:border-brand/60 bg-surface hover:bg-brand-tint/30 text-text hover:text-brand font-semibold text-sm rounded-xl shadow-xs cursor-pointer mt-2.5 transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <svg
                    className="w-4 h-4 text-text-secondary group-hover:text-brand transition-all group-hover:-translate-x-0.5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M10 19l-7-7m0 0l7-7m-7 7h18"
                    />
                  </svg>
                  <span>{t('forgot.backToEmail')}</span>
                </button>
              </Form>
            )}
          </Formik>

          {/* Divider Line */}
          <div className="mt-5 pt-4 border-t border-border/60 text-center text-xs sm:text-sm text-text-secondary">
            {t('forgot.remember')}{' '}
            <button
              type="button"
              onClick={() => setView('login')}
              className="text-brand font-semibold hover:underline cursor-pointer ml-1 bg-transparent border-0 p-0"
            >
              {t('forgot.loginNow')}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
