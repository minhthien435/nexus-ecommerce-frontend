import { useEffect, useRef, useState } from 'react'
import { ErrorMessage, Field, Form, Formik, useField, useFormikContext, type FormikErrors, type FormikHelpers, type FormikTouched } from 'formik'
import { Link, Navigate, useNavigate } from 'react-router'
import * as Yup from 'yup'
import { sellerShopApi, toApiError } from '@/api'
import { loadLocations, type LocationOption, type Locations } from '@/api/locations'
import Breadcrumb from '@/components/common/Breadcrumb'
import EmptyState from '@/components/common/EmptyState'
import FormField from '@/components/common/FormField'
import Icon from '@/components/common/Icon'
import ImageField from '@/components/common/ImageField'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { MIN_SELLER_REPUTATION, ORDER_COMPLETION_REWARD_POINTS, SHOP_PROFILE_COMPLETION_REWARD_POINTS } from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { DEFAULT_SHOP_BANNER, NEW_SHOP_REPUTATION, SHOP_TRUST_LEVELS, shopTrustLevelOf } from '@/constants/shop'
import { isStaffAccount } from '@/constants/staff'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { RegisterShopBody } from '@/types'
import { IMAGE_LINK_MESSAGE, isImageLink } from '@/utils/imageLink'
import { PATTERNS } from '@/utils/validators'

type StepNumber = 1 | 2 | 3

interface OnboardingValues {
  // Step 1: Brand
  name: string
  headline: string
  description: string
  logoUrl: string
  bannerUrl: string
  // Step 2: Warehouse & Contact
  phone: string
  email: string
  provinceCode: string
  districtCode: string
  wardCode: string
  addressLine: string
  // Step 3: Identity & Terms
  identityNumber: string
  agreeTerms: boolean
}

const STEPS: readonly { step: StepNumber; label: string; subtitle: string; icon: string }[] = [
  { step: 1, label: 'Brand Profile', subtitle: 'Name, slogan & visuals', icon: 'storefront' },
  { step: 2, label: 'Warehouse & Contact', subtitle: 'Pickup address & hotline', icon: 'local_shipping' },
  { step: 3, label: 'Tax ID & Terms', subtitle: 'Business Tax ID & policies', icon: 'verified_user' },
]

const STEP_FIELDS: Record<StepNumber, (keyof OnboardingValues)[]> = {
  1: ['name', 'headline', 'description', 'logoUrl', 'bannerUrl'],
  2: ['phone', 'email', 'provinceCode', 'districtCode', 'wardCode', 'addressLine'],
  3: ['identityNumber', 'agreeTerms'],
}

const TEXTAREA_CLASS =
  'min-h-28 w-full rounded border border-input bg-surface px-3 py-2 font-sans text-sm text-ink outline-none placeholder:text-muted focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-ring/20 aria-invalid:border-destructive'

const optionalUrl = Yup.string()
  .trim()
  .max(2048, 'Up to 2,048 characters')
  .test('https-url', IMAGE_LINK_MESSAGE, (value) => !value || isImageLink(value))

const buildSchema = (hasLocations: boolean) =>
  Yup.object({
    name: Yup.string()
      .trim()
      .required('Please enter your shop name')
      .min(3, 'Shop name must be at least 3 characters')
      .max(150, 'Up to 150 characters'),
    headline: Yup.string().trim().max(255, 'Up to 255 characters'),
    description: Yup.string().trim().max(5000, 'Up to 5,000 characters'),
    logoUrl: optionalUrl,
    bannerUrl: optionalUrl,
    phone: Yup.string()
      .trim()
      .required('Please enter the shop hotline')
      .matches(PATTERNS.phoneNumber, 'Enter a valid Vietnamese phone number (e.g. 0901234567)'),
    email: Yup.string().trim().email('Please enter a valid email address').max(255, 'Up to 255 characters'),
    provinceCode: hasLocations ? Yup.string().required('Please choose a province / city') : Yup.string(),
    districtCode: hasLocations ? Yup.string().required('Please choose a district') : Yup.string(),
    wardCode: hasLocations ? Yup.string().required('Please choose a ward') : Yup.string(),
    addressLine: Yup.string()
      .trim()
      .required('Please enter the street address')
      .min(5, 'At least 5 characters')
      .max(500, 'Up to 500 characters'),
    identityNumber: Yup.string()
      .trim()
      .required('Please enter your Business Tax ID (Mã số thuế)')
      .matches(/^[0-9]{10}(-[0-9]{3})?$|^[0-9]{10,13}$/, 'Tax ID must be 10 or 13 digits (e.g. 0101234567 or 0101234567-001)')
      .max(20, 'Up to 20 characters'),
    agreeTerms: Yup.boolean().oneOf([true], 'Please accept the Nexus Seller Policies to open your shop'),
  })

/** Giống hàm slugify của BE (seller-shop.service.ts) để xem trước link chính xác */
function slugifyShopName(value: string): string {
  return (
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 180) || 'your-shop-name'
  )
}

export default function SellerRegisterPage() {
  const { user, updateUser, refreshUser } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [step, setStep] = useState<StepNumber>(1)
  const [locations, setLocations] = useState<Locations | null>(null)
  const [locationsLoaded, setLocationsLoaded] = useState(false)
  const [checkingExistingShop, setCheckingExistingShop] = useState(() => Boolean(user?.roles.includes('SELLER')))
  const [alreadyHasShop, setAlreadyHasShop] = useState(false)
  const submittingRef = useRef(false)
  const completedRef = useRef(false)

  useEffect(() => {
    let active = true
    loadLocations()
      .then((data) => {
        if (!active) return
        setLocations(data)
        setLocationsLoaded(true)
      })
      .catch(() => {
        if (!active) return
        setLocations(null)
        setLocationsLoaded(true)
      })
    return () => {
      active = false
    }
  }, [])

  // Nếu tài khoản đã có quyền SELLER và đã có shop thì chuyển thẳng về Seller Hub
  useEffect(() => {
    if (!user?.roles.includes('SELLER') || completedRef.current) {
      setCheckingExistingShop(false)
      return
    }
    let active = true
    sellerShopApi
      .getMyShop()
      .then((shop) => {
        if (!active) return
        if (shop) setAlreadyHasShop(true)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCheckingExistingShop(false)
      })
    return () => {
      active = false
    }
  }, [user?.roles])

  if (!user) return null

  // Tài khoản nhân viên (Admin, Support) không mở shop, kể cả khi gõ thẳng đường dẫn: mỗi role tách riêng
  if (isStaffAccount(user.roles)) {
    return (
      <main className="page-container py-6">
        <EmptyState
          icon="storefront"
          title="Staff accounts can't open a shop"
          description="Admin and support accounts are kept separate from selling. Use a buyer account to open a shop."
          action={
            <Button asChild>
              <Link to={ROUTES.home}>Back to marketplace</Link>
            </Button>
          }
        />
      </main>
    )
  }
  if (alreadyHasShop) return <Navigate to={ROUTES.sellerProducts} replace />

  if (checkingExistingShop) {
    return (
      <main className="page-container flex flex-col gap-4 py-6" aria-busy="true">
        <div className="skeleton h-28 rounded" />
        <div className="skeleton h-96 rounded" />
      </main>
    )
  }

  const initialValues: OnboardingValues = {
    name: '',
    headline: '',
    description: '',
    logoUrl: '',
    bannerUrl: '',
    phone: user.phoneNumber ?? '',
    email: user.email ?? '',
    provinceCode: '',
    districtCode: '',
    wardCode: '',
    addressLine: '',
    identityNumber: '',
    agreeTerms: false,
  }

  const hasLocations = Boolean(locations)

  const handleNextStep = async (
    targetStep: StepNumber,
    validateForm: () => Promise<FormikErrors<OnboardingValues>>,
    setTouched: (touched: FormikTouched<OnboardingValues>, shouldValidate?: boolean) => Promise<void | FormikErrors<OnboardingValues>>,
    touched: FormikTouched<OnboardingValues>,
  ) => {
    if (targetStep <= step) {
      setStep(targetStep)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    const currentFields = STEP_FIELDS[step]
    const nextTouched: FormikTouched<OnboardingValues> = { ...touched }
    for (const field of currentFields) {
      nextTouched[field] = true
    }
    await setTouched(nextTouched, true)
    const errors = await validateForm()
    const hasStepError = currentFields.some((field) => Boolean(errors[field]))
    if (!hasStepError) {
      setStep(targetStep)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const handleSubmit = async (values: OnboardingValues, { setErrors, setFieldError, setFieldTouched }: FormikHelpers<OnboardingValues>) => {
    if (submittingRef.current) return
    submittingRef.current = true

    const warehouseAddress = locations
      ? locations.format({
          addressLine: values.addressLine.trim(),
          provinceCode: values.provinceCode,
          districtCode: values.districtCode,
          wardCode: values.wardCode,
        })
      : values.addressLine.trim()

    const body: RegisterShopBody = {
      name: values.name.trim(),
      headline: values.headline.trim() || undefined,
      description: values.description.trim() || undefined,
      logoUrl: values.logoUrl.trim() || undefined,
      bannerUrl: values.bannerUrl.trim() || undefined,
      phone: values.phone.trim(),
      email: values.email.trim() || undefined,
      warehouseAddress,
      identityNumber: values.identityNumber.trim(),
    }

    try {
      const registered = await sellerShopApi.registerShop(body)
      completedRef.current = true
      updateUser({ roles: registered.roles })
      showToast({
        type: 'success',
        title: 'Congratulations! Your shop is now open',
        message: `Welcome to Seller Hub, ${registered.name}! You can now list your products.`,
      })
      navigate(ROUTES.sellerProducts, { replace: true })
    } catch (e) {
      const error = toApiError(e)

      // Lỗi 409: trùng tên shop / link shop hoặc tài khoản đã có shop
      if (error.statusCode === 409) {
        if (/already has a shop/i.test(error.message)) {
          await refreshUser().catch(() => {})
          showToast({
            type: 'info',
            icon: 'storefront',
            title: 'Your shop is already registered',
            message: 'Redirecting you to Seller Hub…',
          })
          navigate(ROUTES.sellerProducts, { replace: true })
          return
        }
        const conflictMessage = error.message || 'This shop name is already taken. Please choose another one.'
        setStep(1)
        setFieldTouched('name', true, false)
        setFieldError('name', conflictMessage)
        showToast({
          type: 'error',
          title: 'Shop name unavailable',
          message: conflictMessage,
        })
        window.scrollTo({ top: 0, behavior: 'smooth' })
        return
      }

      if (Object.keys(error.fieldErrors).length > 0) {
        setErrors(error.fieldErrors as FormikErrors<OnboardingValues>)
        if (STEP_FIELDS[1].some((f) => Boolean(error.fieldErrors[f]))) {
          setStep(1)
        } else if (STEP_FIELDS[2].some((f) => Boolean(error.fieldErrors[f])) || error.fieldErrors.warehouseAddress) {
          if (error.fieldErrors.warehouseAddress) {
            setFieldTouched('addressLine', true, false)
            setFieldError('addressLine', error.fieldErrors.warehouseAddress)
          }
          setStep(2)
        }
      }

      showToast({
        type: 'error',
        title: 'Could not open your shop',
        message: error.message,
      })
    } finally {
      submittingRef.current = false
    }
  }

  return (
    <main className="page-container flex flex-col gap-5 py-4 sm:py-6">
      <Breadcrumb items={[{ label: 'Home', to: ROUTES.home }, { label: 'Sell on Nexus' }]} />

      {/* Header Banner */}
      <header className="rounded border border-line bg-surface p-4 sm:p-6">
        <h1 className="m-0 text-xl font-bold text-ink sm:text-2xl">Start Selling on Nexus Marketplace</h1>
        <p className="m-0 mt-1 text-sm text-muted">
          Complete 3 quick steps to launch your official storefront, import products via CSV, and host live auctions.
        </p>
      </header>

      <Formik initialValues={initialValues} validationSchema={buildSchema(hasLocations)} onSubmit={handleSubmit}>
        {({ values, errors, touched, isSubmitting, validateForm, setTouched }) => {
          const previewSlug = slugifyShopName(values.name)
          const formattedWarehouse = locations
            ? locations.format({
                addressLine: values.addressLine.trim(),
                provinceCode: values.provinceCode,
                districtCode: values.districtCode,
                wardCode: values.wardCode,
              })
            : values.addressLine.trim()

          return (
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              <div className="flex min-w-0 flex-col gap-4">
                {/* 3-Step Progress Stepper */}
                <nav aria-label="Onboarding steps" className="rounded border border-line bg-surface p-3 sm:p-4">
                  <ol className="m-0 grid list-none grid-cols-3 gap-2 p-0">
                    {STEPS.map((item, idx) => {
                      const isCompleted = item.step < step
                      const isActive = item.step === step
                      return (
                        <li key={item.step} className="relative flex flex-col items-center text-center">
                          {idx > 0 && (
                            <span
                              aria-hidden="true"
                              className={cn(
                                'absolute top-4 right-1/2 -left-1/2 h-0.5 -translate-y-1/2 transition-colors',
                                isCompleted || isActive ? 'bg-action' : 'bg-line',
                              )}
                            />
                          )}
                          <button
                            type="button"
                            disabled={item.step > step}
                            onClick={() => handleNextStep(item.step, validateForm, setTouched, touched)}
                            className={cn(
                              'relative z-10 flex flex-col items-center gap-1 border-0 bg-transparent p-0',
                              item.step < step ? 'cursor-pointer' : 'cursor-default',
                            )}
                          >
                            <span
                              className={cn(
                                'flex size-8 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors',
                                isCompleted && 'border-action bg-action text-white',
                                isActive && 'border-action bg-surface text-action ring-4 ring-brand/15',
                                !isCompleted && !isActive && 'border-line bg-canvas text-muted',
                              )}
                            >
                              {isCompleted ? <Icon name="check" className="text-[16px]" /> : item.step}
                            </span>
                            <span className={cn('text-xs font-semibold sm:text-[13px]', isActive ? 'text-action' : isCompleted ? 'text-ink' : 'text-muted')}>
                              {item.label}
                            </span>
                            <span className="hidden text-[11px] text-muted sm:block">{item.subtitle}</span>
                          </button>
                        </li>
                      )
                    })}
                  </ol>
                </nav>

                {/* Form Container */}
                <Form noValidate className="flex flex-col gap-5 rounded border border-line bg-surface p-4 sm:p-6">
                  {step === 1 && (
                    <section aria-labelledby="step-1-heading" className="flex flex-col gap-4">
                      <header className="border-b border-line pb-3">
                        <h2 id="step-1-heading" className="m-0 text-lg font-semibold text-ink">
                          Step 1: Brand &amp; Storefront Identity
                        </h2>
                        <p className="m-0 mt-0.5 text-[13px] text-muted">
                          Choose a memorable shop name and customize how buyers see your store on Nexus.
                        </p>
                      </header>

                      <FormField
                        name="name"
                        label="Shop name"
                        required
                        maxLength={150}
                        placeholder="e.g. Bat Trang Ceramic Studio"
                        hint={
                          <span className="inline-flex flex-wrap items-center gap-1 text-xs">
                            <span>Your shop link:</span>
                            <strong className="font-mono text-action">nexus.vn/shop/{previewSlug}</strong>
                          </span>
                        }
                      />

                      <FormField
                        name="headline"
                        label="Slogan / Headline"
                        maxLength={255}
                        placeholder="One short sentence displayed right under your shop name"
                      />

                      <div className="flex flex-col gap-1">
                        <label htmlFor="field-description" className="text-[13px] font-semibold text-ink">
                          Shop introduction
                        </label>
                        <Field
                          as="textarea"
                          id="field-description"
                          name="description"
                          maxLength={5000}
                          aria-invalid={Boolean(touched.description && errors.description)}
                          className={TEXTAREA_CLASS}
                          placeholder="Tell buyers about your products, origin, warranty and return policies…"
                        />
                        <div className="flex items-center justify-between">
                          <ErrorMessage name="description">
                            {(msg) => <p className="m-0 text-xs font-medium text-danger">{msg}</p>}
                          </ErrorMessage>
                          <p className="m-0 ml-auto text-xs text-muted tabular-nums">{values.description.length}/5000</p>
                        </div>
                      </div>

                      <div className="grid gap-4">
                        <ImageField name="logoUrl" label="Logo" shape="round" hint="Square or round image (1:1) recommended" />
                        <ImageField
                          name="bannerUrl"
                          label="Cover banner"
                          shape="wide"
                          fallbackSrc={DEFAULT_SHOP_BANNER}
                          hint="Wide image (3:1). Empty: Nexus shows the default banner."
                        />
                      </div>

                      <div className="mt-2 flex justify-end border-t border-line pt-4">
                        <Button type="button" onClick={() => handleNextStep(2, validateForm, setTouched, touched)}>
                          Continue to Warehouse
                          <Icon name="chevron_right" className="text-[18px]" />
                        </Button>
                      </div>
                    </section>
                  )}

                  {step === 2 && (
                    <section aria-labelledby="step-2-heading" className="flex flex-col gap-4">
                      <header className="border-b border-line pb-3">
                        <h2 id="step-2-heading" className="m-0 text-lg font-semibold text-ink">
                          Step 2: Warehouse &amp; Contact Information
                        </h2>
                        <p className="m-0 mt-0.5 text-[13px] text-muted">
                          Provide your pickup warehouse address so shipping carriers can collect parcels and process returns.
                        </p>
                      </header>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <FormField
                          name="phone"
                          label="Shop hotline"
                          required
                          inputMode="tel"
                          maxLength={12}
                          placeholder="0901234567"
                          hint="10-digit Vietnamese phone number"
                        />
                        <FormField
                          name="email"
                          label="Contact email"
                          type="email"
                          inputMode="email"
                          maxLength={255}
                          placeholder="orders@yourshop.vn"
                          hint="For order and dispute notifications"
                        />
                      </div>

                      {!locationsLoaded ? (
                        <div className="grid gap-4 sm:grid-cols-3">
                          <div className="skeleton h-10 rounded" />
                          <div className="skeleton h-10 rounded" />
                          <div className="skeleton h-10 rounded" />
                        </div>
                      ) : locations ? (
                        <div className="grid gap-4 sm:grid-cols-3">
                          <OnboardingLocationSelect
                            name="provinceCode"
                            label="Province / City"
                            options={locations.provinces}
                            resetFields={['districtCode', 'wardCode']}
                          />
                          <OnboardingLocationSelect
                            name="districtCode"
                            label="District"
                            options={values.provinceCode ? locations.districtsOf(values.provinceCode) : []}
                            resetFields={['wardCode']}
                            disabled={!values.provinceCode}
                          />
                          <OnboardingLocationSelect
                            name="wardCode"
                            label="Ward"
                            options={values.districtCode ? locations.wardsOf(values.provinceCode, values.districtCode) : []}
                            disabled={!values.districtCode}
                          />
                        </div>
                      ) : null}

                      <FormField
                        name="addressLine"
                        label="Warehouse street address"
                        required
                        maxLength={500}
                        placeholder="House number, street, building or industrial park"
                        hint={
                          formattedWarehouse ? (
                            <span>
                              Full pickup address: <strong className="text-ink">{formattedWarehouse}</strong>
                            </span>
                          ) : undefined
                        }
                      />

                      <div className="mt-2 flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-between">
                        <Button type="button" variant="secondary" onClick={() => setStep(1)}>
                          <Icon name="chevron_left" className="text-[18px]" />
                          Back to Brand
                        </Button>
                        <Button type="button" onClick={() => handleNextStep(3, validateForm, setTouched, touched)}>
                          Continue to Verification
                          <Icon name="chevron_right" className="text-[18px]" />
                        </Button>
                      </div>
                    </section>
                  )}

                  {step === 3 && (
                    <section aria-labelledby="step-3-heading" className="flex flex-col gap-4">
                      <header className="border-b border-line pb-3">
                        <h2 id="step-3-heading" className="m-0 text-lg font-semibold text-ink">
                          Step 3: Tax Identification &amp; Seller Commitment
                        </h2>
                        <p className="m-0 mt-0.5 text-[13px] text-muted">
                          Provide your registered business tax identification code (Mã số thuế) and review your shop details before launching.
                        </p>
                      </header>

                      <FormField
                        name="identityNumber"
                        label="Business Tax ID (Mã số thuế)"
                        required
                        maxLength={20}
                        placeholder="e.g. 0101234567 or 0101234567-001"
                        hint="Enter your 10-digit enterprise code or 13-digit branch tax code for invoice and tax compliance."
                      />

                      {/* Summary Review Box */}
                      <div className="rounded border border-line bg-canvas p-4">
                        <h3 className="m-0 mb-2.5 text-xs font-bold tracking-wider text-muted uppercase">Registration Summary</h3>
                        <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-[140px_minmax(0,1fr)]">
                          <dt className="text-muted">Shop name</dt>
                          <dd className="m-0 font-semibold text-ink">{values.name || '—'}</dd>
                          <dt className="text-muted">Public URL</dt>
                          <dd className="m-0 font-mono text-xs text-action">nexus.vn/shop/{previewSlug}</dd>
                          <dt className="text-muted">Hotline</dt>
                          <dd className="m-0 tabular-nums">{values.phone || '—'}</dd>
                          <dt className="text-muted">Warehouse</dt>
                          <dd className="m-0 break-words">{formattedWarehouse || '—'}</dd>
                          <dt className="text-muted">Tax ID</dt>
                          <dd className="m-0 font-mono text-xs text-ink">{values.identityNumber || '—'}</dd>
                        </dl>
                      </div>

                      {/* Marketplace Rules Box */}
                      <div className="rounded border border-line bg-surface p-4">
                        <h3 className="m-0 mb-2 text-sm font-semibold text-ink">Nexus Marketplace Seller Standards</h3>
                        <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-xs text-muted">
                          <li>All listed products and auction items must be authentic, accurately described, and legally permitted for sale.</li>
                          <li>Orders must be packed and handed over to shipping carriers within 48 hours of payment confirmation.</li>
                          <li>Live auction reserve prices and winning bids are binding; sellers must honor all settled auctions.</li>
                          <li>
                            New shops start with a {NEW_SHOP_REPUTATION}/100 Reputation Score and get +{SHOP_PROFILE_COMPLETION_REWARD_POINTS} once the shop
                            profile is complete. Creating auctions needs at least {MIN_SELLER_REPUTATION}/100; each order completed without a dispute adds +
                            {ORDER_COMPLETION_REWARD_POINTS}.
                          </li>
                        </ul>

                        <div className="mt-3.5 border-t border-line pt-3">
                          <label className="flex cursor-pointer items-start gap-2.5 text-sm font-medium text-ink">
                            <Field
                              type="checkbox"
                              name="agreeTerms"
                              className="mt-0.5 size-4 shrink-0 cursor-pointer accent-[var(--color-action)]"
                            />
                            <span>
                              I confirm that the information provided is accurate and I agree to abide by the{' '}
                              <Link to={ROUTES.terms} target="_blank" className="text-action hover:underline">
                                Nexus Merchant Agreement &amp; Marketplace Rules
                              </Link>
                              .<span className="text-danger"> *</span>
                            </span>
                          </label>
                          <ErrorMessage name="agreeTerms">
                            {(msg) => <p className="m-0 mt-1.5 text-xs font-medium text-danger">{msg}</p>}
                          </ErrorMessage>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-between">
                        <Button type="button" variant="secondary" disabled={isSubmitting} onClick={() => setStep(2)}>
                          <Icon name="chevron_left" className="text-[18px]" />
                          Back to Warehouse
                        </Button>
                        <Button type="submit" disabled={isSubmitting}>
                          <Icon name="storefront" className="text-[18px]" />
                          {isSubmitting ? 'Opening your shop…' : 'Complete & Open Shop'}
                        </Button>
                      </div>
                    </section>
                  )}
                </Form>
              </div>

              {/* Right Column: Live Storefront Preview & Contextual Tips */}
              <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
                <LiveStorefrontPreview
                  name={values.name}
                  slug={previewSlug}
                  headline={values.headline}
                  logoUrl={values.logoUrl}
                  bannerUrl={values.bannerUrl}
                  warehouseAddress={formattedWarehouse}
                />
                <OnboardingStepTips step={step} />
              </aside>
            </div>
          )
        }}
      </Formik>
    </main>
  )
}

interface LocationSelectProps {
  name: keyof OnboardingValues
  label: string
  options: LocationOption[]
  resetFields?: (keyof OnboardingValues)[]
  disabled?: boolean
}

function OnboardingLocationSelect({ name, label, options, resetFields = [], disabled }: LocationSelectProps) {
  const [field, meta] = useField<string>(name)
  const { setFieldValue } = useFormikContext<OnboardingValues>()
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

interface LivePreviewProps {
  name: string
  slug: string
  headline: string
  logoUrl: string
  bannerUrl: string
  warehouseAddress: string
}

function LiveStorefrontPreview({ name, slug, headline, logoUrl, bannerUrl, warehouseAddress }: LivePreviewProps) {
  const trustKey = shopTrustLevelOf(NEW_SHOP_REPUTATION)
  const trustInfo = SHOP_TRUST_LEVELS.find((l) => l.key === trustKey) ?? SHOP_TRUST_LEVELS[2]

  const handleImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
  }

  return (
    <section aria-label="Live storefront preview" className="overflow-hidden rounded border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line bg-canvas px-4 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-ink uppercase">
          <span className="size-2 rounded-full bg-emerald-600" />
          Live Storefront Preview
        </span>
        <span className="font-mono text-[11px] text-muted truncate max-w-[180px]">/shop/{slug}</span>
      </div>

      {/* Cover Banner */}
      <div className="relative aspect-[3/1] bg-neutral-800 overflow-hidden border-b border-line">
        {/* Chưa có bìa hoặc link hỏng thì hiện bìa mặc định (giống trang shop thật) */}
        <img
          src={bannerUrl.trim() || DEFAULT_SHOP_BANNER}
          alt=""
          className="size-full object-cover"
          onError={(e) => {
            if (!e.currentTarget.src.endsWith(DEFAULT_SHOP_BANNER)) e.currentTarget.src = DEFAULT_SHOP_BANNER
          }}
        />
      </div>

      {/* Storefront Header Body */}
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center gap-3">
          <div className="relative size-14 shrink-0 overflow-hidden rounded-full border border-line bg-surface shadow-xs flex items-center justify-center">
            {logoUrl.trim() ? (
              <img
                src={logoUrl.trim()}
                alt=""
                className="size-full object-cover"
                onError={handleImgError}
              />
            ) : (
              <span className="flex size-full items-center justify-center bg-brand-tint text-action font-bold text-base">
                {name.trim() ? name.trim().slice(0, 2).toUpperCase() : <Icon name="storefront" className="text-[20px]" />}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="m-0 truncate text-base font-bold text-ink" title={name.trim() || 'Your Shop Name'}>
                {name.trim() || 'Your Shop Name'}
              </p>
              <span className={cn('rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums', trustInfo.badgeClass)}>
                {trustInfo.label} • {NEW_SHOP_REPUTATION}/100
              </span>
            </div>
            {headline.trim() && (
              <p className="m-0 mt-0.5 text-xs text-muted line-clamp-1">
                {headline.trim()}
              </p>
            )}
          </div>
        </div>

        {!headline.trim() && (
          <p className="m-0 text-xs text-muted line-clamp-2">
            Your shop slogan will appear here to welcome customers.
          </p>
        )}

        <div className="grid grid-cols-3 gap-2 rounded border border-line bg-canvas p-2.5 text-center text-xs">
          <div>
            <p className="m-0 font-bold text-ink tabular-nums">5.0 ★</p>
            <p className="m-0 text-[11px] text-muted">Rating</p>
          </div>
          <div className="border-x border-line">
            <p className="m-0 font-bold text-ink tabular-nums">0</p>
            <p className="m-0 text-[11px] text-muted">Products</p>
          </div>
          <div>
            <p className="m-0 font-bold text-ink">Today</p>
            <p className="m-0 text-[11px] text-muted">Joined</p>
          </div>
        </div>

        {warehouseAddress && (
          <div className="flex items-start gap-1.5 text-xs text-muted">
            <Icon name="location_on" className="mt-0.5 shrink-0 text-[15px] text-action" />
            <span className="line-clamp-2">{warehouseAddress}</span>
          </div>
        )}
      </div>
    </section>
  )
}

function OnboardingStepTips({ step }: { step: StepNumber }) {
  const tips: Record<StepNumber, { title: string; items: string[] }> = {
    1: {
      title: 'Tips for Step 1: Brand Identity',
      items: [
        'Pick a unique, memorable name (3–150 characters). Avoid generic terms or restricted brand names.',
        'Your public shop URL is automatically generated from your shop name.',
        'You can update your slogan, description, logo and banner anytime in Seller Hub.',
      ],
    },
    2: {
      title: 'Tips for Step 2: Warehouse & Pickup',
      items: [
        'Couriers (GHN, GHTK) use your warehouse address to collect parcels and return undelivered packages.',
        'Select your exact Province, District, and Ward so shipping fees are calculated accurately.',
        'Keep your hotline active during business hours for courier coordination.',
      ],
    },
    3: {
      title: 'Tips for Step 3: Tax Identification & Launch',
      items: [
        'Enter your 10-digit enterprise Tax ID or 13-digit branch code (e.g. 0101234567 or 0101234567-001).',
        'Once submitted, your account is immediately granted SELLER access without logging in again.',
        'You can add products one-by-one or bulk import via CSV right after registration.',
      ],
    },
  }

  const current = tips[step]
  return (
    <section className="rounded border border-line bg-surface p-4">
      <div className="flex items-center gap-2">
        <Icon name="info" className="text-[18px] text-action" />
        <h3 className="m-0 text-sm font-semibold text-ink">{current.title}</h3>
      </div>
      <ul className="m-0 mt-2.5 flex list-disc flex-col gap-1.5 pl-4 text-xs text-muted">
        {current.items.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>
    </section>
  )
}

