import { useState, type ChangeEvent } from 'react'
import { Formik, Form, Field, ErrorMessage, type FormikHelpers } from 'formik'
import * as Yup from 'yup'
import { authApi, toApiError } from '@/api'
import { useAuthModal } from '@/hooks/useAuthModal'
import { useToast } from '@/hooks/useToast'
import { useCountdown } from '@/hooks/useCountdown'
import { PATTERNS } from '@/utils/validators'
import PasswordStrength from '@/components/auth/PasswordStrength'
import EmailSuggestions from '@/components/common/EmailSuggestions'

const RESEND_COOLDOWN_SECONDS = 60
const DEFAULT_OTP_TTL_SECONDS = 600

type EmailValues = { email: string }
type OtpValues = { otp: string }
type ResetValues = { newPassword: string; confirmPassword: string }

function formatMinutesSeconds(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function ModalForgotPassword() {
  const { view, setView, authData, updateAuthData } = useAuthModal()
  const { showToast } = useToast()

  const [alertError, setAlertError] = useState<string | null>(null)
  const [alertType, setAlertType] = useState<'otp_expired' | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [otpKey, setOtpKey] = useState(0)
  const [otpEndTime, setOtpEndTime] = useState<number | null>(null)
  const [resendEndTime, setResendEndTime] = useState<number | null>(null)
  const [isResending, setIsResending] = useState(false)

  const email = authData.email || ''
  const resetToken = authData.resetToken || ''

  const otpRemaining = useCountdown(otpEndTime)
  const resendRemaining = useCountdown(resendEndTime)

  // Step 1: Submit email
  const handleStep1 = async (values: EmailValues, { setSubmitting, setErrors }: FormikHelpers<EmailValues>) => {
    setAlertError(null)
    setAlertType(null)
    try {
      const trimmedEmail = values.email.trim()
      const res = await authApi.forgotPassword({ email: trimmedEmail })
      const now = Date.now()
      const expiresIn = typeof res?.expiresIn === 'number' ? res.expiresIn : DEFAULT_OTP_TTL_SECONDS
      setOtpEndTime(now + expiresIn * 1000)
      setResendEndTime(now + RESEND_COOLDOWN_SECONDS * 1000)

      updateAuthData({ email: res.email || trimmedEmail })
      setView('verify-otp')
      showToast({
        type: 'info',
        title: 'OTP Code Sent',
        message: 'Please check your email for the 6-digit verification code.',
      })
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setAlertError(error?.message || 'An error occurred. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  // Resend OTP
  const handleResendOtp = async () => {
    if (resendRemaining > 0 || isResending) return
    setIsResending(true)
    setAlertError(null)
    setAlertType(null)
    try {
      const res = await authApi.forgotPassword({ email })
      const now = Date.now()
      const expiresIn = typeof res?.expiresIn === 'number' ? res.expiresIn : DEFAULT_OTP_TTL_SECONDS
      setOtpEndTime(now + expiresIn * 1000)
      setResendEndTime(now + RESEND_COOLDOWN_SECONDS * 1000)
      setOtpKey((k) => k + 1)
      showToast({
        type: 'info',
        title: 'OTP Code Resent',
        message: 'Please check your email for the new 6-digit verification code.',
      })
    } catch (e) {
      const error = toApiError(e)
      setAlertError(error?.message || 'Could not resend OTP code. Please try again later.')
    } finally {
      setIsResending(false)
    }
  }

  // Step 2: Verify OTP
  const handleStep2 = async (values: OtpValues, { setSubmitting, setErrors }: FormikHelpers<OtpValues>) => {
    setAlertError(null)
    setAlertType(null)
    try {
      const res = await authApi.verifyResetOtp({ email, otp: values.otp.trim() })
      updateAuthData({ resetToken: res.resetToken })
      setView('reset-password')
    } catch (e) {
      const error = toApiError(e)
      if (error?.statusCode === 422 || error?.errorCode === 'UNPROCESSABLE_ENTITY') {
        setAlertError(error?.message || 'The OTP code has expired. Please request a new code.')
        setAlertType('otp_expired')
      } else if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setAlertError(error?.message || 'Invalid OTP code.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  // Step 3: Reset Password
  const handleStep3 = async (values: ResetValues, { setSubmitting, setErrors }: FormikHelpers<ResetValues>) => {
    setAlertError(null)
    setAlertType(null)
    try {
      await authApi.resetPassword({
        resetToken,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      })
      showToast({
        type: 'success',
        title: 'Password Updated',
        message: 'Your password has been successfully reset. Please sign in with your new password.',
      })
      // Quay lại màn hình login của pop-up theo đúng yêu cầu
      setView('login')
    } catch (e) {
      const error = toApiError(e)
      if (error?.statusCode === 422 || error?.errorCode === 'UNPROCESSABLE_ENTITY') {
        setAlertError('Your reset session has expired. Please request a new code.')
        setView('forgot-password')
      } else if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setAlertError(error?.message || 'An error occurred. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="w-full">
      {/* View: Nhập Email Quên mật khẩu */}
      {view === 'forgot-password' && (
        <>
          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-text">Forgot Password</h2>
            <p className="mt-1 text-sm text-text-secondary">
              Don&apos;t worry! Enter your email and we&apos;ll send an OTP code to reset your password.
            </p>
          </div>

          {alertError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-3 rounded-lg border border-danger/30 bg-danger/10 p-3.5 text-sm text-danger"
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                  clipRule="evenodd"
                />
              </svg>
              <p className="font-medium flex-1">{alertError}</p>
            </div>
          )}

          <Formik
            initialValues={{ email: email || '' }}
            validationSchema={Yup.object({
              email: Yup.string()
                .trim()
                .matches(PATTERNS.email, 'Invalid email format')
                .required('Please enter your email'),
            })}
            onSubmit={handleStep1}
          >
            {({ isSubmitting, touched, errors, values, setFieldValue }) => (
              <Form className="space-y-4" noValidate>
                <div>
                  <label htmlFor="fp-email" className="block text-sm font-medium text-text mb-1.5">
                    Email Address
                  </label>
                  <Field
                    type="email"
                    id="fp-email"
                    name="email"
                    autoComplete="email"
                    className={`w-full h-11 px-3.5 border rounded-lg text-sm bg-surface text-text transition-all outline-hidden focus:ring-2 focus:ring-action/20 focus:border-action ${
                      touched.email && errors.email ? 'border-danger' : 'border-border'
                    }`}
                    placeholder="name@example.com"
                  />
                  <EmailSuggestions
                    value={values.email}
                    onChange={(val) => setFieldValue('email', val)}
                  />
                  <ErrorMessage name="email" component="div" className="mt-1 text-xs text-danger font-medium" />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary w-full h-11 text-base font-semibold shadow-xs cursor-pointer mt-2"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Sending code...' : 'Send OTP Code'}
                </button>
              </Form>
            )}
          </Formik>

          <div className="mt-6 pt-5 border-t border-border text-center text-sm text-text-secondary">
            Remembered your password?{' '}
            <button
              type="button"
              onClick={() => setView('login')}
              className="text-action font-semibold hover:underline cursor-pointer ml-1 bg-transparent border-0 p-0"
            >
              Back to sign in
            </button>
          </div>
        </>
      )}

      {/* View: Xác thực mã OTP */}
      {view === 'verify-otp' && (
        <Formik
          key={otpKey}
          initialValues={{ otp: '' }}
          validationSchema={Yup.object({
            otp: Yup.string()
              .trim()
              .matches(PATTERNS.otp, 'OTP code must be 6 digits')
              .required('Please enter the OTP code'),
          })}
          onSubmit={handleStep2}
        >
          {({ isSubmitting, touched, errors, setFieldValue }) => (
            <>
              <div className="mb-6">
                <h2 className="text-2xl font-bold tracking-tight text-text">Verify OTP</h2>
                <p className="mt-1 text-sm text-text-secondary">
                  Enter the 6-digit code sent to <strong>{email}</strong>
                </p>
              </div>

              {alertError && (
                <div
                  role="alert"
                  className="mb-4 flex flex-col gap-2 rounded-lg border border-danger/30 bg-danger/10 p-3.5 text-sm text-danger"
                >
                  <p className="font-medium">{alertError}</p>
                  {alertType === 'otp_expired' && (
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleResendOtp}
                        disabled={resendRemaining > 0 || isResending}
                        className="btn btn-secondary btn-sm text-xs cursor-pointer"
                      >
                        {resendRemaining > 0 ? `Resend in ${resendRemaining}s` : 'Resend new code'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setView('forgot-password')}
                        className="btn btn-outline btn-sm text-xs cursor-pointer"
                      >
                        Use another email
                      </button>
                    </div>
                  )}
                </div>
              )}

              <Form className="space-y-4" noValidate>
                <div>
                  <label htmlFor="fp-otp" className="block text-sm font-medium text-text mb-1.5">
                    6-Digit OTP Code
                  </label>
                  <Field
                    type="text"
                    id="fp-otp"
                    name="otp"
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="one-time-code"
                    className={`w-full h-11 px-3.5 border rounded-lg text-center tracking-[0.3em] font-mono text-lg bg-surface text-text transition-all outline-hidden focus:ring-2 focus:ring-action/20 focus:border-action ${
                      touched.otp && errors.otp ? 'border-danger' : 'border-border'
                    }`}
                    placeholder="000000"
                    onChange={(e: ChangeEvent<HTMLInputElement>) => {
                      const numeric = e.target.value.replace(/\D/g, '').slice(0, 6)
                      setFieldValue('otp', numeric)
                    }}
                  />
                  <ErrorMessage name="otp" component="div" className="mt-1 text-xs text-danger font-medium" />

                  <div className="mt-3 flex items-center justify-between text-xs text-text-secondary">
                    <span>
                      {otpRemaining > 0 ? (
                        <>
                          Expires in: <strong className="text-text font-semibold">{formatMinutesSeconds(otpRemaining)}</strong>
                        </>
                      ) : (
                        <strong className="text-danger">Code has expired</strong>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={resendRemaining > 0 || isResending}
                      className="font-semibold text-action hover:underline disabled:opacity-50 cursor-pointer"
                    >
                      {resendRemaining > 0 ? `Resend in ${resendRemaining}s` : 'Resend code'}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn btn-primary w-full h-11 text-base font-semibold shadow-xs cursor-pointer mt-2"
                  disabled={isSubmitting || otpRemaining <= 0}
                >
                  {isSubmitting ? 'Verifying...' : 'Verify OTP'}
                </button>

                <div className="text-center pt-2">
                  <button
                    type="button"
                    onClick={() => setView('forgot-password')}
                    className="text-xs font-semibold text-text-secondary hover:text-text cursor-pointer"
                  >
                    ← Change email address
                  </button>
                </div>
              </Form>
            </>
          )}
        </Formik>
      )}

      {/* View: Nhập một mật khẩu mới */}
      {view === 'reset-password' && (
        <>
          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-text">Set New Password</h2>
            <p className="mt-1 text-sm text-text-secondary">
              Please enter your new password to complete the reset.
            </p>
          </div>

          {alertError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-3 rounded-lg border border-danger/30 bg-danger/10 p-3.5 text-sm text-danger"
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                  clipRule="evenodd"
                />
              </svg>
              <p className="font-medium flex-1">{alertError}</p>
            </div>
          )}

          <Formik
            initialValues={{ newPassword: '', confirmPassword: '' }}
            validationSchema={Yup.object({
              newPassword: Yup.string()
                .matches(
                  PATTERNS.password,
                  'Min 8 chars, with uppercase, lowercase, number & special char (!@#$%^&*)'
                )
                .required('Please enter your new password'),
              confirmPassword: Yup.string()
                .oneOf([Yup.ref('newPassword')], 'Passwords do not match')
                .required('Please confirm your new password'),
            })}
            onSubmit={handleStep3}
          >
            {({ isSubmitting, touched, errors, values }) => (
              <Form className="space-y-4" noValidate>
                <div>
                  <label htmlFor="fp-newPassword" className="block text-sm font-medium text-text mb-1.5">
                    New Password
                  </label>
                  <div className="relative">
                    <Field
                      type={showPassword ? 'text' : 'password'}
                      id="fp-newPassword"
                      name="newPassword"
                      autoComplete="new-password"
                      className={`w-full h-11 pl-3.5 pr-10 border rounded-lg text-sm bg-surface text-text transition-all outline-hidden focus:ring-2 focus:ring-action/20 focus:border-action ${
                        touched.newPassword && errors.newPassword ? 'border-danger' : 'border-border'
                      }`}
                      placeholder="Enter new password"
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text cursor-pointer p-1 bg-transparent border-0 flex items-center justify-center"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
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
                  <div className="mt-2">
                    <PasswordStrength value={values.newPassword} />
                  </div>
                </div>

                <div>
                  <label htmlFor="fp-confirmPassword" className="block text-sm font-medium text-text mb-1.5">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Field
                      type={showConfirmPassword ? 'text' : 'password'}
                      id="fp-confirmPassword"
                      name="confirmPassword"
                      autoComplete="new-password"
                      className={`w-full h-11 pl-3.5 pr-10 border rounded-lg text-sm bg-surface text-text transition-all outline-hidden focus:ring-2 focus:ring-action/20 focus:border-action ${
                        touched.confirmPassword && errors.confirmPassword ? 'border-danger' : 'border-border'
                      }`}
                      placeholder="Confirm new password"
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text cursor-pointer p-1 bg-transparent border-0 flex items-center justify-center"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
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

                <button
                  type="submit"
                  className="btn btn-primary w-full h-11 text-base font-semibold shadow-xs cursor-pointer mt-2"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Updating password...' : 'Update Password'}
                </button>
              </Form>
            )}
          </Formik>
        </>
      )}
    </div>
  )
}
