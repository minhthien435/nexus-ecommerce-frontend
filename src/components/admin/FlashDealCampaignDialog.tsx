import { useState, type FormEvent } from 'react'
import { Calendar, Clock, Loader2, Plus, Save, Store, Zap } from 'lucide-react'
import { adminApi, toApiError } from '@/api'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { AdminFlashDealCampaign } from '@/types'
import {
  FLASH_DEAL_MIN_DURATION_MIN,
  validateCampaignSchedule,
  type CampaignScheduleErrors,
} from '@/utils/adminFlashDeals'
import { minDateTimeLocal, minEndDateTimeLocal, toDateTimeLocal } from '@/utils/dateTimeInput'
import {
  FLASH_DEAL_DEFAULT_MAX_ITEMS_PER_SELLER,
  hasRegistration,
  registrationRulesBody,
  validateRegistrationRules,
  type RegistrationRulesErrors,
  type RegistrationRulesForm,
} from '@/utils/flashDealRegistration'

interface FlashDealCampaignDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Null = create a new campaign; provided = edit existing campaign */
  campaign: AdminFlashDealCampaign | null
  onSaved: (saved: AdminFlashDealCampaign) => void
}

export default function FlashDealCampaignDialog({
  open,
  onOpenChange,
  campaign,
  onSaved,
}: FlashDealCampaignDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        {open && (
          <CampaignForm
            key={campaign?.id ?? 'new'}
            campaign={campaign}
            onSaved={onSaved}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function CampaignForm({
  campaign,
  onSaved,
  onClose,
}: {
  campaign: AdminFlashDealCampaign | null
  onSaved: (saved: AdminFlashDealCampaign) => void
  onClose: () => void
}) {
  const { showToast } = useToast()
  const isEdit = Boolean(campaign)
  const isActive = campaign?.status === 'ACTIVE'

  const [openedAt] = useState(() => Date.now())
  const defaultStart = minDateTimeLocal(openedAt, 10)
  const defaultEnd = minEndDateTimeLocal(defaultStart, 120, openedAt)

  const [title, setTitle] = useState(campaign?.title ?? '')
  const [status, setStatus] = useState<'DRAFT' | 'SCHEDULED'>(
    campaign?.status === 'DRAFT' ? 'DRAFT' : 'SCHEDULED',
  )
  const [startsAt, setStartsAt] = useState(campaign ? toDateTimeLocal(campaign.startsAt) : defaultStart)
  const [endsAt, setEndsAt] = useState(campaign ? toDateTimeLocal(campaign.endsAt) : defaultEnd)
  const [errors, setErrors] = useState<CampaignScheduleErrors>({})
  const [submitting, setSubmitting] = useState(false)
  // Seller tự đăng ký SKU (kế hoạch 23/11): đợt cũ / không bật thì không gửi field nào, BE chạy như trước
  const hadRegistration = Boolean(campaign && hasRegistration(campaign))
  const [rules, setRules] = useState<RegistrationRulesForm>(() => ({
    enabled: hadRegistration,
    opensAt: campaign?.registrationOpensAt ? toDateTimeLocal(campaign.registrationOpensAt) : '',
    closesAt: campaign?.registrationClosesAt ? toDateTimeLocal(campaign.registrationClosesAt) : '',
    minDiscountPercent: campaign?.minDiscountPercent != null ? String(campaign.minDiscountPercent) : '',
    minReputation: campaign?.minReputation != null ? String(campaign.minReputation) : '',
    maxItemsPerSeller: String(campaign?.maxItemsPerSeller ?? FLASH_DEAL_DEFAULT_MAX_ITEMS_PER_SELLER),
  }))
  const [ruleErrors, setRuleErrors] = useState<RegistrationRulesErrors>({})
  const setRule = (patch: Partial<RegistrationRulesForm>) => {
    setRules((prev) => ({ ...prev, ...patch }))
    setRuleErrors({})
  }
  const toggleRegistration = (enabled: boolean) => {
    if (!enabled) return setRule({ enabled })
    // Bật lần đầu: mở nhận đăng ký ngay, hạn chót 30 phút trước giờ bắt đầu đợt
    const startMs = startsAt ? new Date(startsAt).getTime() : Number.NaN
    setRule({
      enabled,
      opensAt: rules.opensAt || minDateTimeLocal(Date.now(), 0),
      closesAt: rules.closesAt || (Number.isNaN(startMs) ? '' : toDateTimeLocal(startMs - 30 * 60_000)),
    })
  }

  const startMin = isActive ? undefined : minDateTimeLocal(openedAt, 0)
  const endMin = minEndDateTimeLocal(startsAt, FLASH_DEAL_MIN_DURATION_MIN, openedAt)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (submitting) return

    const nextErrors = validateCampaignSchedule({
      title,
      startsAt,
      endsAt,
      allowPastStart: isActive,
      nowMs: Date.now(),
    })
    setErrors(nextErrors)
    const nextRuleErrors = isActive ? {} : validateRegistrationRules(rules, startsAt)
    setRuleErrors(nextRuleErrors)
    if (Object.keys(nextErrors).length > 0 || Object.keys(nextRuleErrors).length > 0) return
    // Chỉ gửi luật đăng ký khi bật, hoặc khi tắt một đợt từng bật (gửi null)
    const rulesBody = !isActive && (rules.enabled || hadRegistration) ? registrationRulesBody(rules) : {}

    setSubmitting(true)
    try {
      const saved = campaign
        ? await adminApi.updateAdminFlashDeal(
            campaign.id,
            isActive
              ? {
                  title: title.trim(),
                  endsAt: new Date(endsAt).toISOString(),
                }
              : {
                  title: title.trim(),
                  startsAt: new Date(startsAt).toISOString(),
                  endsAt: new Date(endsAt).toISOString(),
                  status,
                  ...rulesBody,
                },
          )
        : await adminApi.createAdminFlashDeal({
            title: title.trim(),
            startsAt: new Date(startsAt).toISOString(),
            endsAt: new Date(endsAt).toISOString(),
            status,
            ...rulesBody,
          })
      showToast({
        type: 'success',
        title: isEdit ? 'Campaign updated' : 'Campaign created',
        message: saved.title,
      })
      onSaved(saved)
      onClose()
    } catch (err) {
      showToast({
        type: 'error',
        title: isEdit ? 'Could not update campaign' : 'Could not create campaign',
        message: toApiError(err).message,
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Zap className="size-5 text-action" />
          {isEdit ? 'Edit Flash Deal campaign' : 'Create Flash Deal campaign'}
        </DialogTitle>
        <DialogDescription>
          {isActive
            ? 'This campaign is currently live. You can rename it or extend the end time.'
            : `Set the campaign schedule. Campaigns must last at least ${FLASH_DEAL_MIN_DURATION_MIN} minutes and cannot start in the past.`}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="fd-campaign-title" className="text-xs font-semibold text-ink">
          Campaign title <span className="text-danger">*</span>
        </label>
        <Input
          id="fd-campaign-title"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
            if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }))
          }}
          placeholder="e.g. Noon Tech Flash Sale"
          maxLength={150}
          disabled={submitting}
          aria-invalid={Boolean(errors.title)}
          className={cn(errors.title && 'border-danger')}
        />
        {errors.title && (
          <p role="alert" className="m-0 text-xs text-danger">
            {errors.title}
          </p>
        )}
      </div>

      {!isActive && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="fd-campaign-status" className="text-xs font-semibold text-ink">
            Initial status
          </label>
          <NativeSelect
            id="fd-campaign-status"
            value={status}
            disabled={submitting}
            onChange={(e) => setStatus(e.target.value as 'DRAFT' | 'SCHEDULED')}
          >
            <option value="SCHEDULED">Scheduled (goes live automatically at start time)</option>
            <option value="DRAFT">Draft (hidden until scheduled)</option>
          </NativeSelect>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="fd-starts-at" className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <Calendar className="size-3.5 text-muted" />
            Start time <span className="text-danger">*</span>
          </label>
          <Input
            id="fd-starts-at"
            type="datetime-local"
            value={startsAt}
            min={startMin}
            disabled={submitting || isActive}
            onChange={(e) => {
              const nextStart = e.target.value
              setStartsAt(nextStart)
              if (errors.startsAt || errors.endsAt) {
                setErrors((prev) => ({ ...prev, startsAt: undefined, endsAt: undefined }))
              }
            }}
            aria-invalid={Boolean(errors.startsAt)}
            className={cn('tabular-nums', errors.startsAt && 'border-danger')}
          />
          {errors.startsAt ? (
            <p role="alert" className="m-0 text-xs text-danger">
              {errors.startsAt}
            </p>
          ) : isActive ? (
            <p className="m-0 text-[11px] text-muted">Start time is locked while live.</p>
          ) : null}
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="fd-ends-at" className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <Clock className="size-3.5 text-muted" />
            End time <span className="text-danger">*</span>
          </label>
          <Input
            id="fd-ends-at"
            type="datetime-local"
            value={endsAt}
            min={endMin}
            disabled={submitting}
            onChange={(e) => {
              setEndsAt(e.target.value)
              if (errors.endsAt) setErrors((prev) => ({ ...prev, endsAt: undefined }))
            }}
            aria-invalid={Boolean(errors.endsAt)}
            className={cn('tabular-nums', errors.endsAt && 'border-danger')}
          />
          {errors.endsAt ? (
            <p role="alert" className="m-0 text-xs text-danger">
              {errors.endsAt}
            </p>
          ) : (
            <p className="m-0 text-[11px] text-muted">At least {FLASH_DEAL_MIN_DURATION_MIN} minutes after start.</p>
          )}
        </div>
      </div>

      <RegistrationRulesSection
        rules={rules}
        errors={ruleErrors}
        locked={isActive}
        disabled={submitting}
        onToggle={toggleRegistration}
        onChange={setRule}
      />

      <DialogFooter className="pt-2">
        <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? (
            <Loader2 className="size-4 animate-spin" />
          ) : isEdit ? (
            <Save className="size-4" />
          ) : (
            <Plus className="size-4" />
          )}
          {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create campaign'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** Luật cho seller tự đăng ký SKU (kế hoạch 23/11). Đợt đang chạy thì chỉ xem, không đổi được */
function RegistrationRulesSection({
  rules,
  errors,
  locked,
  disabled,
  onToggle,
  onChange,
}: {
  rules: RegistrationRulesForm
  errors: RegistrationRulesErrors
  locked: boolean
  disabled: boolean
  onToggle: (enabled: boolean) => void
  onChange: (patch: Partial<RegistrationRulesForm>) => void
}) {
  const field = (
    id: keyof RegistrationRulesErrors,
    label: string,
    input: { type?: string; placeholder?: string; hint: string },
  ) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`fd-reg-${id}`} className="text-xs font-semibold text-ink">
        {label}
      </label>
      <Input
        id={`fd-reg-${id}`}
        type={input.type ?? 'text'}
        inputMode={input.type ? undefined : 'numeric'}
        value={rules[id]}
        placeholder={input.placeholder}
        disabled={disabled}
        onChange={(e) => onChange({ [id]: input.type ? e.target.value : e.target.value.replace(/[^\d]/g, '') })}
        aria-invalid={Boolean(errors[id])}
        className={cn('tabular-nums', errors[id] && 'border-danger')}
      />
      {errors[id] ? (
        <p role="alert" className="m-0 text-xs text-danger">
          {errors[id]}
        </p>
      ) : (
        <p className="m-0 text-[11px] text-muted">{input.hint}</p>
      )}
    </div>
  )

  return (
    <fieldset className="m-0 flex flex-col gap-3 rounded border border-line p-3">
      <legend className="px-1 text-xs font-semibold text-ink">Seller registration</legend>
      <label className="flex cursor-pointer items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 size-4 accent-action"
          checked={rules.enabled}
          disabled={disabled || locked}
          onChange={(e) => onToggle(e.target.checked)}
        />
        <span>
          <span className="flex items-center gap-1.5 font-medium">
            <Store className="size-4 text-muted" />
            Let sellers register their SKUs
          </span>
          <span className="block text-xs text-muted">
            {locked
              ? 'Registration rules cannot change while the campaign is live.'
              : 'Sellers set their own flash price and quota. You approve or decline each SKU before the sale starts.'}
          </span>
        </span>
      </label>

      {rules.enabled && !locked && (
        <div className="grid gap-3 sm:grid-cols-2">
          {field('opensAt', 'Registration opens', { type: 'datetime-local', hint: 'Sellers can register from this time.' })}
          {field('closesAt', 'Registration deadline', { type: 'datetime-local', hint: 'On or before the sale start time.' })}
          {field('minDiscountPercent', 'Minimum discount (%)', { placeholder: 'Default: 5% or 1,000₫', hint: 'Optional, 5 to 90.' })}
          {field('minReputation', 'Minimum shop reputation', { placeholder: 'No minimum', hint: 'Optional, 0 to 100.' })}
          {field('maxItemsPerSeller', 'SKUs per shop', { hint: 'How many SKUs each shop can register (1 to 100).' })}
        </div>
      )}
    </fieldset>
  )
}
