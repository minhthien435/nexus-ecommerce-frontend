import { useEffect, useMemo, useRef, useState } from 'react'
import { ErrorMessage, Field, Form, Formik, useField, useFormikContext, type FormikErrors, type FormikHelpers, type FormikTouched } from 'formik'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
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
import {
  MIN_ORDER_NET_SUBTOTAL_FOR_REPUTATION,
  MIN_SELLER_REPUTATION,
  ORDER_COMPLETION_REWARD_POINTS,
  REPUTATION_BUYER_COOLDOWN_DAYS,
  SHOP_PROFILE_COMPLETION_REWARD_POINTS,
} from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { DEFAULT_SHOP_BANNER, NEW_SHOP_REPUTATION, SHOP_TRUST_LEVELS, shopTrustLevelOf } from '@/constants/shop'
import { isStaffAccount } from '@/constants/staff'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { RegisterShopBody } from '@/types'
import { formatVND } from '@/utils/format'
import { isImageLink } from '@/utils/imageLink'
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

const STEP_META: readonly { step: StepNumber; icon: string }[] = [
  { step: 1, icon: 'storefront' },
  { step: 2, icon: 'local_shipping' },
  { step: 3, icon: 'verified_user' },
]

const STEP_FIELDS: Record<StepNumber, (keyof OnboardingValues)[]> = {
  1: ['name', 'headline', 'description', 'logoUrl', 'bannerUrl'],
  2: ['phone', 'email', 'provinceCode', 'districtCode', 'wardCode', 'addressLine'],
  3: ['identityNumber', 'agreeTerms'],
}

const TEXTAREA_CLASS =
  'min-h-28 w-full rounded border border-input bg-surface px-3 py-2 font-sans text-sm text-ink outline-none placeholder:text-muted focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-ring/20 aria-invalid:border-destructive'

const buildSchema = (t: TFunction<'seller'>, hasLocations: boolean) => {
  const optionalUrl = Yup.string()
    .trim()
    .max(2048, t('shop.validation.regUrlMax'))
    .test('https-url', t('products.validation.imageLinkInvalid'), (value) => !value || isImageLink(value))

  return Yup.object({
    name: Yup.string()
      .trim()
      .required(t('shop.validation.regNameRequired'))
      .min(3, t('shop.validation.regNameMin'))
      .max(150, t('shop.validation.regNameMax')),
    headline: Yup.string().trim().max(255, t('shop.validation.headlineMax')),
    description: Yup.string().trim().max(5000, t('shop.validation.descMax')),
    logoUrl: optionalUrl,
    bannerUrl: optionalUrl,
    phone: Yup.string()
      .trim()
      .required(t('shop.validation.regPhoneRequired'))
      .matches(PATTERNS.phoneNumber, t('shop.validation.regPhonePattern')),
    email: Yup.string().trim().email(t('shop.validation.regEmailInvalid')).max(255, t('shop.validation.emailMax')),
    provinceCode: hasLocations ? Yup.string().required(t('shop.validation.regProvinceRequired')) : Yup.string(),
    districtCode: hasLocations ? Yup.string().required(t('shop.validation.regDistrictRequired')) : Yup.string(),
    wardCode: hasLocations ? Yup.string().required(t('shop.validation.regWardRequired')) : Yup.string(),
    addressLine: Yup.string()
      .trim()
      .required(t('shop.validation.regAddressRequired'))
      .min(5, t('shop.validation.regAddressMin'))
      .max(500, t('shop.validation.regAddressMax')),
    identityNumber: Yup.string()
      .trim()
      .required(t('shop.validation.regTaxIdRequired'))
      .matches(/^[0-9]{10}(-[0-9]{3})?$|^[0-9]{10,13}$/, t('shop.validation.regTaxIdPattern'))
      .max(20, t('shop.validation.regTaxIdMax')),
    agreeTerms: Yup.boolean().oneOf([true], t('shop.validation.regAgreeTerms')),
  })
}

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
  const { t } = useTranslation('seller')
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
  const hasLocations = Boolean(locations)
  const validationSchema = useMemo(() => buildSchema(t, hasLocations), [t, hasLocations])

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
          title={t('shop.register.staffTitle')}
          description={t('shop.register.staffDesc')}
          action={
            <Button asChild>
              <Link to={ROUTES.home}>{t('shop.register.staffBtn')}</Link>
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

  const orderRule = t('reputation.orderRewardRule', {
    points: ORDER_COMPLETION_REWARD_POINTS,
    minSubtotal: formatVND(MIN_ORDER_NET_SUBTOTAL_FOR_REPUTATION),
    days: REPUTATION_BUYER_COOLDOWN_DAYS,
  })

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
        title: t('shop.register.toastSuccessTitle'),
        message: t('shop.register.toastSuccessMsg', { name: registered.name }),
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
            title: t('shop.register.toastAlreadyTitle'),
            message: t('shop.register.toastAlreadyMsg'),
          })
          navigate(ROUTES.sellerProducts, { replace: true })
          return
        }
        const conflictMessage = error.message || t('shop.register.toastConflictFallback')
        setStep(1)
        setFieldTouched('name', true, false)
        setFieldError('name', conflictMessage)
        showToast({
          type: 'error',
          title: t('shop.register.toastConflictTitle'),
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
        title: t('shop.register.toastErrorTitle'),
        message: error.message,
      })
    } finally {
      submittingRef.current = false
    }
  }

  return (
    <main className="page-container flex flex-col gap-5 py-4 sm:py-6">
      <Breadcrumb items={[{ label: t('common.home'), to: ROUTES.home }, { label: t('shop.register.breadcrumb') }]} />

      {/* Header Banner */}
      <header className="rounded border border-line bg-surface p-4 sm:p-6">
        <h1 className="m-0 text-xl font-bold text-ink sm:text-2xl">{t('shop.register.title')}</h1>
        <p className="m-0 mt-1 text-sm text-muted">{t('shop.register.subtitle')}</p>
      </header>

      <Formik initialValues={initialValues} validationSchema={validationSchema} onSubmit={handleSubmit}>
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
                <nav aria-label={t('shop.register.stepsAria')} className="rounded border border-line bg-surface p-3 sm:p-4">
                  <ol className="m-0 grid list-none grid-cols-3 gap-2 p-0">
                    {STEP_META.map((item, idx) => {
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
                              {t(`shop.register.steps.${item.step}.label` as never)}
                            </span>
                            <span className="hidden text-[11px] text-muted sm:block">
                              {t(`shop.register.steps.${item.step}.subtitle` as never)}
                            </span>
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
                          {t('shop.register.step1.heading')}
                        </h2>
                        <p className="m-0 mt-0.5 text-[13px] text-muted">
                          {t('shop.register.step1.subtitle')}
                        </p>
                      </header>

                      <FormField
                        name="name"
                        label={t('shop.register.step1.nameLabel')}
                        required
                        maxLength={150}
                        placeholder={t('shop.register.step1.namePlaceholder')}
                        hint={
                          <span className="inline-flex flex-wrap items-center gap-1 text-xs">
                            <span>{t('shop.register.step1.shopLinkPrefix')}</span>
                            <strong className="font-mono text-action">nexus.vn/shop/{previewSlug}</strong>
                          </span>
                        }
                      />

                      <FormField
                        name="headline"
                        label={t('shop.register.step1.headlineLabel')}
                        maxLength={255}
                        placeholder={t('shop.register.step1.headlinePlaceholder')}
                      />

                      <div className="flex flex-col gap-1">
                        <label htmlFor="field-description" className="text-[13px] font-semibold text-ink">
                          {t('shop.register.step1.descLabel')}
                        </label>
                        <Field
                          as="textarea"
                          id="field-description"
                          name="description"
                          maxLength={5000}
                          aria-invalid={Boolean(touched.description && errors.description)}
                          className={TEXTAREA_CLASS}
                          placeholder={t('shop.register.step1.descPlaceholder')}
                        />
                        <div className="flex items-center justify-between">
                          <ErrorMessage name="description">
                            {(msg) => <p className="m-0 text-xs font-medium text-danger">{msg}</p>}
                          </ErrorMessage>
                          <p className="m-0 ml-auto text-xs text-muted tabular-nums">{t('shop.charCounter', { count: values.description.length })}</p>
                        </div>
                      </div>

                      <div className="grid gap-4">
                        <ImageField
                          name="logoUrl"
                          label={t('shop.register.step1.logoLabel')}
                          shape="round"
                          hint={t('shop.register.step1.logoHint')}
                        />
                        <ImageField
                          name="bannerUrl"
                          label={t('shop.register.step1.bannerLabel')}
                          shape="wide"
                          fallbackSrc={DEFAULT_SHOP_BANNER}
                          hint={t('shop.register.step1.bannerHint')}
                        />
                      </div>

                      <div className="mt-2 flex justify-end border-t border-line pt-4">
                        <Button type="button" onClick={() => handleNextStep(2, validateForm, setTouched, touched)}>
                          {t('shop.register.step1.nextBtn')}
                          <Icon name="chevron_right" className="text-[18px]" />
                        </Button>
                      </div>
                    </section>
                  )}

                  {step === 2 && (
                    <section aria-labelledby="step-2-heading" className="flex flex-col gap-4">
                      <header className="border-b border-line pb-3">
                        <h2 id="step-2-heading" className="m-0 text-lg font-semibold text-ink">
                          {t('shop.register.step2.heading')}
                        </h2>
                        <p className="m-0 mt-0.5 text-[13px] text-muted">
                          {t('shop.register.step2.subtitle')}
                        </p>
                      </header>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <FormField
                          name="phone"
                          label={t('shop.register.step2.phoneLabel')}
                          required
                          inputMode="tel"
                          maxLength={12}
                          placeholder="0901234567"
                          hint={t('shop.register.step2.phoneHint')}
                        />
                        <FormField
                          name="email"
                          label={t('shop.register.step2.emailLabel')}
                          type="email"
                          inputMode="email"
                          maxLength={255}
                          placeholder="orders@yourshop.vn"
                          hint={t('shop.register.step2.emailHint')}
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
                            label={t('shop.register.step2.provinceLabel')}
                            options={locations.provinces}
                            resetFields={['districtCode', 'wardCode']}
                          />
                          <OnboardingLocationSelect
                            name="districtCode"
                            label={t('shop.register.step2.districtLabel')}
                            options={values.provinceCode ? locations.districtsOf(values.provinceCode) : []}
                            resetFields={['wardCode']}
                            disabled={!values.provinceCode}
                          />
                          <OnboardingLocationSelect
                            name="wardCode"
                            label={t('shop.register.step2.wardLabel')}
                            options={values.districtCode ? locations.wardsOf(values.provinceCode, values.districtCode) : []}
                            disabled={!values.districtCode}
                          />
                        </div>
                      ) : null}

                      <FormField
                        name="addressLine"
                        label={t('shop.register.step2.addressLabel')}
                        required
                        maxLength={500}
                        placeholder={t('shop.register.step2.addressPlaceholder')}
                        hint={
                          formattedWarehouse ? (
                            <span>
                              {t('shop.register.step2.fullPickupPrefix')} <strong className="text-ink">{formattedWarehouse}</strong>
                            </span>
                          ) : undefined
                        }
                      />

                      <div className="mt-2 flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-between">
                        <Button type="button" variant="secondary" onClick={() => setStep(1)}>
                          <Icon name="chevron_left" className="text-[18px]" />
                          {t('shop.register.step2.backBtn')}
                        </Button>
                        <Button type="button" onClick={() => handleNextStep(3, validateForm, setTouched, touched)}>
                          {t('shop.register.step2.nextBtn')}
                          <Icon name="chevron_right" className="text-[18px]" />
                        </Button>
                      </div>
                    </section>
                  )}

                  {step === 3 && (
                    <section aria-labelledby="step-3-heading" className="flex flex-col gap-4">
                      <header className="border-b border-line pb-3">
                        <h2 id="step-3-heading" className="m-0 text-lg font-semibold text-ink">
                          {t('shop.register.step3.heading')}
                        </h2>
                        <p className="m-0 mt-0.5 text-[13px] text-muted">
                          {t('shop.register.step3.subtitle')}
                        </p>
                      </header>

                      <FormField
                        name="identityNumber"
                        label={t('shop.register.step3.taxIdLabel')}
                        required
                        maxLength={20}
                        placeholder={t('shop.register.step3.taxIdPlaceholder')}
                        hint={t('shop.register.step3.taxIdHint')}
                      />

                      {/* Summary Review Box */}
                      <div className="rounded border border-line bg-canvas p-4">
                        <h3 className="m-0 mb-2.5 text-xs font-bold tracking-wider text-muted uppercase">{t('shop.register.step3.summaryTitle')}</h3>
                        <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-[140px_minmax(0,1fr)]">
                          <dt className="text-muted">{t('shop.register.step3.summaryName')}</dt>
                          <dd className="m-0 font-semibold text-ink">{values.name || '—'}</dd>
                          <dt className="text-muted">{t('shop.register.step3.summaryUrl')}</dt>
                          <dd className="m-0 font-mono text-xs text-action">nexus.vn/shop/{previewSlug}</dd>
                          <dt className="text-muted">{t('shop.register.step3.summaryHotline')}</dt>
                          <dd className="m-0 tabular-nums">{values.phone || '—'}</dd>
                          <dt className="text-muted">{t('shop.register.step3.summaryWarehouse')}</dt>
                          <dd className="m-0 break-words">{formattedWarehouse || '—'}</dd>
                          <dt className="text-muted">{t('shop.register.step3.summaryTaxId')}</dt>
                          <dd className="m-0 font-mono text-xs text-ink">{values.identityNumber || '—'}</dd>
                        </dl>
                      </div>

                      {/* Marketplace Rules Box */}
                      <div className="rounded border border-line bg-surface p-4">
                        <h3 className="m-0 mb-2 text-sm font-semibold text-ink">{t('shop.register.step3.rulesTitle')}</h3>
                        <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-xs text-muted">
                          <li>{t('shop.register.step3.rule1')}</li>
                          <li>{t('shop.register.step3.rule2')}</li>
                          <li>{t('shop.register.step3.rule3')}</li>
                          <li>
                            {t('shop.register.step3.rule4', {
                              startRep: NEW_SHOP_REPUTATION,
                              profilePoints: SHOP_PROFILE_COMPLETION_REWARD_POINTS,
                              minRep: MIN_SELLER_REPUTATION,
                              orderRule,
                            })}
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
                              {t('shop.register.step3.agreePrefix')}{' '}
                              <Link to={ROUTES.terms} target="_blank" className="text-action hover:underline">
                                {t('shop.register.step3.agreeLink')}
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
                          {t('shop.register.step3.backBtn')}
                        </Button>
                        <Button type="submit" disabled={isSubmitting}>
                          <Icon name="storefront" className="text-[18px]" />
                          {isSubmitting ? t('shop.register.step3.submitting') : t('shop.register.step3.submitBtn')}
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
  const { t } = useTranslation('seller')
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
        <option value="">{t('shop.register.step2.choose')}</option>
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
  const { t } = useTranslation('seller')
  const trustKey = shopTrustLevelOf(NEW_SHOP_REPUTATION)
  const trustInfo = SHOP_TRUST_LEVELS.find((l) => l.key === trustKey) ?? SHOP_TRUST_LEVELS[2]

  const handleImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
  }

  return (
    <section aria-label={t('shop.register.preview.ariaLabel')} className="overflow-hidden rounded border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line bg-canvas px-4 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-ink uppercase">
          <span className="size-2 rounded-full bg-emerald-600" />
          {t('shop.register.preview.title')}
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
              <p className="m-0 truncate text-base font-bold text-ink" title={name.trim() || t('shop.register.preview.defaultName')}>
                {name.trim() || t('shop.register.preview.defaultName')}
              </p>
              <span className={cn('rounded px-1.5 py-0.5 text-[10px] font-bold tabular-nums', trustInfo.badgeClass)}>
                {t(`shop.trustLevels.${trustKey}` as never)} • {NEW_SHOP_REPUTATION}/100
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
            {t('shop.register.preview.defaultSlogan')}
          </p>
        )}

        <div className="grid grid-cols-3 gap-2 rounded border border-line bg-canvas p-2.5 text-center text-xs">
          <div>
            <p className="m-0 font-bold text-ink tabular-nums">5.0 ★</p>
            <p className="m-0 text-[11px] text-muted">{t('shop.register.preview.rating')}</p>
          </div>
          <div className="border-x border-line">
            <p className="m-0 font-bold text-ink tabular-nums">0</p>
            <p className="m-0 text-[11px] text-muted">{t('shop.register.preview.products')}</p>
          </div>
          <div>
            <p className="m-0 font-bold text-ink">{t('shop.register.preview.today')}</p>
            <p className="m-0 text-[11px] text-muted">{t('shop.register.preview.joined')}</p>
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
  const { t } = useTranslation('seller')
  const items = t(`shop.register.tips.${step}.items` as never, { returnObjects: true }) as string[]

  return (
    <section className="rounded border border-line bg-surface p-4">
      <div className="flex items-center gap-2">
        <Icon name="info" className="text-[18px] text-action" />
        <h3 className="m-0 text-sm font-semibold text-ink">{t(`shop.register.tips.${step}.title` as never)}</h3>
      </div>
      <ul className="m-0 mt-2.5 flex list-disc flex-col gap-1.5 pl-4 text-xs text-muted">
        {items.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>
    </section>
  )
}

