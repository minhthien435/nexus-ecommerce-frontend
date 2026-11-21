import { useState, type FormEvent } from 'react'
import { Calendar, Clock, Loader2, Plus, Save, Zap } from 'lucide-react'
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
      <DialogContent className="sm:max-w-lg">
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
    if (Object.keys(nextErrors).length > 0) return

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
                },
          )
        : await adminApi.createAdminFlashDeal({
            title: title.trim(),
            startsAt: new Date(startsAt).toISOString(),
            endsAt: new Date(endsAt).toISOString(),
            status,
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
