import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { Formik, Form, Field, ErrorMessage, type FormikHelpers } from 'formik'
import * as Yup from 'yup'
import ReCAPTCHA from 'react-google-recaptcha'
import { useAuth } from '@/hooks/useAuth'
import { ROUTES } from '@/constants/routes'
import { getEmailDomainError } from '@/utils/validators'
import EmailSuggestions from '@/components/common/EmailSuggestions'
import { toApiError } from '@/api'
import type { AccountLockedData } from '@/types'

const RECAPTCHA_SITE_KEY =
  import.meta.env.VITE_RECAPTCHA_SITE_KEY || '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI'

interface LoginValues {
  email: string
  password: string
}

function formatCountdown(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s < 10 ? '0' : ''}${s}`
}

export default function LoginForm() {
  const { login } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [alertError, setAlertError] = useState<string | null>(null)
  const [lockoutRemaining, setLockoutRemaining] = useState<number | null>(null)

  // --- Approach B: State & Ref riêng cho reCAPTCHA (tách biệt khỏi Formik) ---
  const recaptchaRef = useRef<ReCAPTCHA | null>(null)
  const [captchaVerified, setCaptchaVerified] = useState(false)
  const [captchaError, setCaptchaError] = useState<string | null>(null)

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
    password: Yup.string()
      .required('Password is required'),
  })

  const initialValues: LoginValues = {
    email: '',
    password: '',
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
      // Gửi payload tách biệt theo kiến trúc service { email, password, captchaToken }
      await login({
        email: values.email.trim(),
        password: values.password,
        captchaToken,
      })
      // Đăng nhập thành công -> reset captcha
      recaptchaRef.current?.reset()
      setCaptchaVerified(false)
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
        setAlertError(error.message || 'Your account has been temporarily locked due to 5 failed login attempts.')
      } else if (error?.statusCode === 403 || error?.errorCode === 'FORBIDDEN') {
        setAlertError('Your account has been suspended. Please contact support.')
      } else if (error?.statusCode === 401 || error?.errorCode === 'UNAUTHORIZED') {
        setAlertError('Invalid email or password.')
      } else if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      } else {
        setAlertError(error?.message || 'An unexpected error occurred. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="w-full max-w-[400px]">
      <h1 className="text-2xl font-bold text-text mb-2">Log in</h1>
      <p className="text-sm text-text-secondary mb-6 leading-normal">
        Welcome back! Enter your details to access your account and bids.
      </p>

      {alertError && (
        <div className="flex items-start justify-between gap-3 p-3.5 mb-5 rounded bg-red-50 border border-red-200 text-red-700 text-sm" role="alert">
          <div>
            <p className="m-0">{alertError}</p>
            {lockoutRemaining != null && lockoutRemaining > 0 && (
              <p className="mt-1 font-semibold">
                Try again in: {formatCountdown(lockoutRemaining ?? 0)}
              </p>
            )}
          </div>
          {!lockoutRemaining && (
            <button
              type="button"
              className="text-lg leading-none text-red-700 hover:text-red-900 cursor-pointer"
              onClick={() => setAlertError(null)}
              aria-label="Dismiss error"
            >
              ×
            </button>
          )}
        </div>
      )}

      <Formik
        initialValues={initialValues}
        validationSchema={validationSchema}
        onSubmit={handleSubmit}
      >
        {({ isSubmitting, errors, touched, values, setFieldValue }) => (
          <Form className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="text-sm font-semibold text-text">Email address</label>
              <Field
                type="email"
                id="email"
                name="email"
                list="login-email-suggestions"
                className={`w-full h-10 px-3 border rounded text-sm bg-surface text-text transition-colors outline-hidden focus:border-action ${
                  touched.email && errors.email ? 'border-danger' : 'border-border'
                }`}
                placeholder="name@example.com"
                autoComplete="email"
              />
              <EmailSuggestions
                value={values.email}
                onChange={(val) => setFieldValue('email', val)}
                datalistId="login-email-suggestions"
                lang="en"
              />
              <ErrorMessage name="email" component="div" className="text-xs text-danger font-medium" />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="text-sm font-semibold text-text">Password</label>
                <Link to={ROUTES.forgotPassword} className="text-xs font-semibold text-action hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Field
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  name="password"
                  className={`w-full h-10 pl-3 pr-10 border rounded text-sm bg-surface text-text transition-colors outline-hidden focus:border-action ${
                    touched.password && errors.password ? 'border-danger' : 'border-border'
                  }`}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text cursor-pointer"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
              <ErrorMessage name="password" component="div" className="text-xs text-danger font-medium" />
            </div>

            {/* reCAPTCHA v2 Component (Style Tailwind theo yêu cầu: căn giữa, viền, background nhẹ) */}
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

            {/* Nút Login: disabled khi !captchaVerified */}
            <button
              type="submit"
              className={`btn w-full mt-1 transition-colors ${
                !captchaVerified || isSubmitting || (lockoutRemaining ?? 0) > 0
                  ? '!bg-gray-400 !cursor-not-allowed text-white opacity-90'
                  : 'btn-primary cursor-pointer'
              }`}
              disabled={!captchaVerified || isSubmitting || (lockoutRemaining ?? 0) > 0}
            >
              {(lockoutRemaining ?? 0) > 0
                ? `Try again in ${formatCountdown(lockoutRemaining ?? 0)}`
                : isSubmitting
                  ? 'Logging in...'
                  : 'Log in'}
            </button>
          </Form>
        )}
      </Formik>

      <div className="mt-6 pt-5 border-t border-border text-center text-sm text-text-secondary">
        <p className="m-0">
          No account yet?{' '}
          <Link to={ROUTES.register} className="text-action font-semibold hover:underline">
            Register
          </Link>
        </p>
      </div>
    </div>
  )
}
