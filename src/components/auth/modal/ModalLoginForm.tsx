import { useState, useEffect, useRef } from 'react'
import { Formik, Form, Field, ErrorMessage, type FormikHelpers } from 'formik'
import * as Yup from 'yup'
import ReCAPTCHA from 'react-google-recaptcha'
import { GoogleLogin } from '@react-oauth/google'
import { useAuth } from '@/hooks/useAuth'
import { useAuthModal } from '@/hooks/useAuthModal'
import { toApiError } from '@/api'
import type { AccountLockedData, User } from '@/types'
import { getEmailDomainError } from '@/utils/validators'
import EmailSuggestions from '@/components/common/EmailSuggestions'

const RECAPTCHA_SITE_KEY =
  import.meta.env.VITE_RECAPTCHA_SITE_KEY || '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI'

interface ModalLoginFormProps {
  /** Nhận user vừa đăng nhập (useAuth().user lúc này chưa kịp cập nhật) để chọn trang mở tiếp theo role */
  onSuccess?: (user: User) => void
}

interface LoginValues {
  email: string
  password: string
  rememberMe: boolean
}

function formatCountdown(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s < 10 ? '0' : ''}${s}`
}

export default function ModalLoginForm({ onSuccess }: ModalLoginFormProps) {
  const { setView, authData } = useAuthModal()
  // ✅ Gộp lại: lấy cả login và loginWithGoogle
  const { login, loginWithGoogle } = useAuth()

  const [showPassword, setShowPassword] = useState(false)
  const [alertError, setAlertError] = useState<string | null>(null)
  const [lockoutRemaining, setLockoutRemaining] = useState<number | null>(null)

  // ✅ Giữ lại reCAPTCHA State & Ref của bạn
  const recaptchaRef = useRef<ReCAPTCHA | null>(null)
  const [captchaVerified, setCaptchaVerified] = useState(false)
  const [captchaError, setCaptchaError] = useState<string | null>(null)

  // ✅ Giữ lại Google Login Handler của đồng đội
  const handleGoogleSuccess = async (credentialResponse: { credential?: string }) => {
    if (!credentialResponse.credential) return
    setAlertError(null)
    try {
      const user = await loginWithGoogle(credentialResponse.credential)
      if (onSuccess) onSuccess(user)
    } catch (e) {
      const error = toApiError(e)
      if (error?.errorCode === 'ACCOUNT_DELETED') {
        setAlertError(error.message || 'This account has been deleted or does not exist.')
      } else if (error?.errorCode === 'ACCOUNT_LOCKED' || error?.errorCode === 'ACCOUNT_SUSPENDED') {
        setAlertError(error.message || 'Your account has been locked. Please contact support for assistance.')
      } else {
        setAlertError(error?.message || 'Failed to sign in with Google.')
      }
    }
  }

  useEffect(() => {
    if (!lockoutRemaining || lockoutRemaining <= 0) return

    const timer = setInterval(() => {
      setLockoutRemaining((prev) => {
        if (prev == null || prev <= 1) {
          clearInterval(timer)
          setAlertError(null)
          return null
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [lockoutRemaining])

  const handleCaptchaChange = (token: string | null) => {
    if (token) {
      setCaptchaVerified(true)
      setCaptchaError(null)
    } else {
      setCaptchaVerified(false)
    }
  }

  const handleCaptchaExpired = () => {
    setCaptchaVerified(false)
    setCaptchaError('reCAPTCHA verification has expired. Please verify again.')
  }

  const validationSchema = Yup.object().shape({
    email: Yup.string()
      .trim()
      .email('Please enter a valid email address')
      .test('valid-email-domain', function (val) {
        const err = getEmailDomainError(val, 'en')
        if (err) return this.createError({ message: err })
        return true
      })
      .required('Email is required'),
    password: Yup.string().required('Password is required'),
  })

  const initialValues: LoginValues = {
    // Vừa đăng ký xong thì email được điền sẵn
    email: authData.email ?? '',
    password: '',
    rememberMe: true,
  }

  const handleSubmit = async (values: LoginValues, { setSubmitting, setErrors }: FormikHelpers<LoginValues>) => {
    setAlertError(null)
    setCaptchaError(null)

    // Lấy captchaToken trực tiếp từ ref
    const captchaToken = recaptchaRef.current?.getValue()
    if (!captchaToken) {
      setCaptchaError('Please confirm you are not a robot')
      setSubmitting(false)
      return
    }

    try {
      const user = await login({
        email: values.email.trim(),
        password: values.password,
        rememberMe: values.rememberMe,
        captchaToken,
      })
      // Đăng nhập thành công -> reset captcha
      recaptchaRef.current?.reset()
      setCaptchaVerified(false)
      if (onSuccess) onSuccess(user)
    } catch (e) {
      // Đăng nhập thất bại -> BẮT BUỘC reset captcha để bắt buộc người dùng tick lại
      recaptchaRef.current?.reset()
      setCaptchaVerified(false)

      const error = toApiError(e)
      if (error?.errorCode === 'ACCOUNT_TEMPORARILY_LOCKED') {
        let seconds = 15 * 60
        const lock = error.data as Partial<AccountLockedData> | null
        if (typeof lock?.remainingSeconds === 'number') {
          seconds = lock.remainingSeconds
        } else if (lock?.lockedUntil) {
          const diff = Math.ceil((new Date(lock.lockedUntil).getTime() - Date.now()) / 1000)
          if (diff > 0) seconds = diff
        }
        setLockoutRemaining(seconds)
        setAlertError(
          error.message ||
          'Account is temporarily locked due to too many failed attempts. Please try again later.'
        )
      } else if (error?.errorCode === 'ACCOUNT_DELETED') {
        setAlertError(error.message || 'This account has been deleted or does not exist.')
      } else if (error?.errorCode === 'ACCOUNT_LOCKED' || error?.errorCode === 'ACCOUNT_SUSPENDED') {
        setAlertError(error.message || 'Your account has been locked. Please contact support for assistance.')
      } else if (error?.statusCode === 403 || error?.errorCode === 'FORBIDDEN') {
        setAlertError('Your account has been suspended. Please contact support.')
      } else if (error?.statusCode === 401 || error?.errorCode === 'UNAUTHORIZED') {
        setAlertError('Invalid email or password.')
      } else if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setAlertError(error?.message || 'Invalid email or password.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="w-full">
      <div className="mb-5 text-center">
        <h2 className="text-2xl font-bold tracking-tight text-text">Login</h2>
        <p className="mt-1 text-xs sm:text-sm text-text-secondary">
          Welcome back! Enter your credentials to continue.
        </p>
      </div>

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
            {lockoutRemaining != null && lockoutRemaining > 0 && (
              <p className="m-0 mt-0.5 text-xs opacity-90">
                Time remaining: <strong>{formatCountdown(lockoutRemaining ?? 0)}</strong>
              </p>
            )}
          </div>
        </div>
      )}

      <Formik
        initialValues={initialValues}
        validationSchema={validationSchema}
        onSubmit={handleSubmit}
      >
        {({ isSubmitting, touched, errors, values, setFieldValue }) => (
          <Form className="space-y-4" noValidate>
            <div>
              <label htmlFor="modal-email" className="block text-xs font-semibold tracking-wider text-text-secondary uppercase mb-1.5">
                EMAIL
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
                  id="modal-email"
                  name="email"
                  className={`w-full h-11 pl-10 pr-3.5 border rounded-xl text-sm bg-surface text-text placeholder:text-text-secondary/50 transition-all outline-hidden focus:ring-2 focus:ring-brand/20 focus:border-brand ${touched.email && errors.email ? 'border-danger' : 'border-border'
                    }`}
                  placeholder="email@gmail.com"
                  autoComplete="email"
                />
              </div>
              <EmailSuggestions
                value={values.email}
                onChange={(val) => setFieldValue('email', val)}
              />
              <ErrorMessage name="email" component="div" className="mt-1 text-xs text-danger font-medium" />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="modal-password" className="text-xs font-semibold tracking-wider text-text-secondary uppercase">
                  PASSWORD
                </label>
                <button
                  type="button"
                  onClick={() => setView('forgot-password')}
                  className="text-xs font-semibold text-brand hover:underline cursor-pointer bg-transparent border-0 p-0"
                >
                  Forgot Password?
                </button>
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
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <Field
                  type={showPassword ? 'text' : 'password'}
                  id="modal-password"
                  name="password"
                  className={`w-full h-11 pl-10 pr-10 border rounded-xl text-sm bg-surface text-text placeholder:text-text-secondary/50 transition-all outline-hidden focus:ring-2 focus:ring-brand/20 focus:border-brand ${touched.password && errors.password ? 'border-danger' : 'border-border'
                    }`}
                  placeholder="••••••••"
                  autoComplete="current-password"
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
              <ErrorMessage name="password" component="div" className="mt-1 text-xs text-danger font-medium" />
            </div>

            {/* Keep me signed in Checkbox */}
            <div className="flex items-center gap-2 pt-0.5">
              <Field
                type="checkbox"
                id="modal-rememberMe"
                name="rememberMe"
                className="h-4 w-4 rounded border-border text-brand accent-brand focus:ring-brand/20 cursor-pointer"
              />
              <label htmlFor="modal-rememberMe" className="text-xs sm:text-sm text-text-secondary cursor-pointer select-none hover:text-text">
                Keep me signed in
              </label>
            </div>

            {/* ✅ reCAPTCHA v2 Component của bạn */}
            <div className="flex flex-col gap-1.5 my-1">
              <div className="flex justify-center">
                <ReCAPTCHA
                  ref={recaptchaRef}
                  sitekey={RECAPTCHA_SITE_KEY}
                  hl="en"
                  onChange={handleCaptchaChange}
                  onExpired={handleCaptchaExpired}
                />
              </div>
              {captchaError && (
                <div className="text-xs text-danger font-medium text-center" role="alert">
                  {captchaError}
                </div>
              )}
            </div>

            {/* ✅ Nút LOGIN: Gộp style của đồng đội + logic disabled !captchaVerified của bạn */}
            <button
              type="submit"
              className={`w-full h-11 sm:h-12 bg-action hover:bg-action-hover text-white font-bold text-sm tracking-wider uppercase rounded-xl shadow-xs cursor-pointer mt-3 transition-colors flex items-center justify-center ${!captchaVerified || isSubmitting || (lockoutRemaining ?? 0) > 0
                ? '!bg-gray-400 !cursor-not-allowed opacity-60'
                : ''
                }`}
              disabled={!captchaVerified || isSubmitting || (lockoutRemaining ?? 0) > 0}
            >
              {(lockoutRemaining ?? 0) > 0
                ? `Try again in ${formatCountdown(lockoutRemaining ?? 0)}`
                : isSubmitting
                  ? 'Signing in...'
                  : 'LOGIN'}
            </button>
          </Form>
        )}
      </Formik>

      {/* OR Divider */}
      <div className="relative my-4 flex items-center justify-center">
        <div className="border-t border-border w-full" />
        <span className="bg-surface px-3 text-[11px] font-semibold tracking-wider text-text-secondary uppercase absolute">
          OR
        </span>
      </div>

      {/* ✅ Google OAuth Login Button của đồng đội */}
      <div className="flex justify-center w-full [&>div]:w-full [&_iframe]:!w-full [&_iframe]:!max-w-full">
        <GoogleLogin
          onSuccess={handleGoogleSuccess}
          onError={() => setAlertError('Google sign in failed. Please try again.')}
          shape="pill"
          theme="outline"
          width="100%"
        />
      </div>

      {/* Footer: Register Link */}
      <div className="mt-5 pt-4 border-t border-border/60 text-center text-xs sm:text-sm text-text-secondary">
        No account yet?{' '}
        <button
          type="button"
          onClick={() => setView('register')}
          className="text-brand font-semibold hover:underline cursor-pointer ml-1 bg-transparent border-0 p-0"
        >
          Register Now
        </button>
      </div>
    </div>
  )
}