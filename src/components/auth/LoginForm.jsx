import { useState, useEffect } from 'react'
import { Link } from 'react-router'
import { Formik, Form, Field, ErrorMessage } from 'formik'
import * as Yup from 'yup'
import { useAuth } from '@/hooks/useAuth'
import { ROUTES } from '@/constants/routes'
import './LoginForm.css'

function formatCountdown(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s < 10 ? '0' : ''}${s}`
}

export default function LoginForm() {
  const { login } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [alertError, setAlertError] = useState(null)
  const [lockoutRemaining, setLockoutRemaining] = useState(null)

  // Countdown timer cho trường hợp tài khoản bị tạm khóa 15 phút (BR-01 §1.2)
  useEffect(() => {
    if (!lockoutRemaining || lockoutRemaining <= 0) return

    const timer = setInterval(() => {
      setLockoutRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          setAlertError(null)
          return null
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [lockoutRemaining])

  const validationSchema = Yup.object().shape({
    email: Yup.string()
      .trim()
      .email('Please enter a valid email address')
      .required('Email is required'),
    password: Yup.string()
      .required('Password is required'),
  })

  const initialValues = {
    email: '',
    password: '',
  }

  const handleSubmit = async (values, { setSubmitting, setErrors }) => {
    setAlertError(null)
    try {
      await login({ email: values.email.trim(), password: values.password })
    } catch (error) {
      // 1. ACCOUNT_TEMPORARILY_LOCKED: hiện thông báo khóa kèm đếm ngược mm:ss và vô hiệu hóa nút
      if (error?.errorCode === 'ACCOUNT_TEMPORARILY_LOCKED') {
        let seconds = 15 * 60
        if (typeof error?.data?.remainingSeconds === 'number') {
          seconds = error.data.remainingSeconds
        } else if (error?.data?.lockedUntil) {
          const diff = Math.ceil((new Date(error.data.lockedUntil).getTime() - Date.now()) / 1000)
          if (diff > 0) seconds = diff
        }
        setLockoutRemaining(seconds)
        setAlertError(error.message || 'Your account has been temporarily locked due to 5 failed login attempts.')
      // 2. 403: tài khoản bị khóa
      } else if (error?.statusCode === 403 || error?.errorCode === 'FORBIDDEN') {
        setAlertError('Your account has been suspended. Please contact support.')
      // 3. 401 UNAUTHORIZED: hiện banner role="alert" với thông báo chung
      } else if (error?.statusCode === 401 || error?.errorCode === 'UNAUTHORIZED') {
        setAlertError('Invalid email or password.')
      // 4. fieldErrors có phần tử (Object.keys > 0)
      } else if (Object.keys(error?.fieldErrors ?? {}).length > 0) {
        setErrors(error.fieldErrors)
      // 5. Còn lại dùng error.message
      } else {
        setAlertError(error?.message || 'An unexpected error occurred. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-form">
      <h1 className="login-form__title">Log in</h1>
      <p className="login-form__subtitle">
        Welcome back! Enter your details to access your account and bids.
      </p>

      {alertError && (
        <div className="login-form__alert" role="alert">
          <div>
            <p>{alertError}</p>
            {lockoutRemaining > 0 && (
              <p className="login-form__countdown">
                Try again in: {formatCountdown(lockoutRemaining)}
              </p>
            )}
          </div>
          {!lockoutRemaining && (
            <button
              type="button"
              className="login-form__alert-close"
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
        {({ isSubmitting, errors, touched }) => (
          <Form className="login-form__form">
            <div className="login-form__field">
              <label htmlFor="email">Email address</label>
              <Field
                type="email"
                id="email"
                name="email"
                className={`login-form__input ${touched.email && errors.email ? 'is-invalid' : ''}`}
                placeholder="name@example.com"
                autoComplete="email"
              />
              <ErrorMessage name="email" component="div" className="login-form__error" />
            </div>

            <div className="login-form__field login-form__password">
              <div className="login-form__label-row">
                <label htmlFor="password">Password</label>
                <Link to={ROUTES.forgotPassword} className="login-form__link">
                  Forgot password?
                </Link>
              </div>
              <div style={{ position: 'relative' }}>
                <Field
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  name="password"
                  className={`login-form__input login-form__input--has-toggle ${
                    touched.password && errors.password ? 'is-invalid' : ''
                  }`}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="login-form__toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <ErrorMessage name="password" component="div" className="login-form__error" />
            </div>

            <button
              type="submit"
              className="btn btn-primary login-form__submit"
              disabled={isSubmitting || lockoutRemaining > 0}
            >
              {lockoutRemaining > 0
                ? `Try again in ${formatCountdown(lockoutRemaining)}`
                : isSubmitting
                  ? 'Logging in...'
                  : 'Log in'}
            </button>
          </Form>
        )}
      </Formik>

      <div className="login-form__footer">
        <p>
          No account yet?{' '}
          <Link to={ROUTES.register} className="login-form__link login-form__link--strong">
            Register
          </Link>
        </p>
      </div>
    </div>
  )
}
