import { notificationApi } from '@/api'
import { SectionError } from '@/components/common/Section'
import {
  MANDATORY_NOTIFICATION_TYPES,
  NOTIFICATION_GROUP_LABEL,
  NOTIFICATION_TYPE_INFO,
  type NotificationGroup,
} from '@/constants/notifications'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { NotificationChannel, NotificationPreference, NotificationType } from '@/types'

const CHANNELS: { channel: NotificationChannel; label: string }[] = [
  { channel: 'PUSH', label: 'In-app' },
  { channel: 'EMAIL', label: 'Email' },
]
const GROUPS: NotificationGroup[] = ['orders', 'auctions', 'selling', 'account']
const keyOf = (type: string, channel: string) => `${type}:${channel}`

// Tab Settings của /account/notifications (N3): bật / tắt In-app và Email cho từng loại thông báo.
// Mỗi công tắc lưu ngay (đổi trước trên màn hình, lỗi thì trả lại). 2 loại bắt buộc (phạt, huỷ đơn) luôn bật.
export default function NotificationSettings() {
  const { showToast } = useToast()
  const prefs = useAsync(() => notificationApi.getNotificationPreferences(), [])
  const { setData } = prefs

  if (prefs.error) return <SectionError error={prefs.error} onRetry={prefs.reload} />
  if (!prefs.data)
    return (
      <div className="flex flex-col gap-2 rounded border border-line bg-surface p-4" aria-busy="true">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton h-10" />
        ))}
      </div>
    )

  const enabled = new Map(prefs.data.map((p) => [keyOf(p.notificationType, p.channel), p.isEnabled]))
  const knownTypes = new Set<string>(prefs.data.map((p) => p.notificationType))

  const setLocal = (pref: NotificationPreference) =>
    setData((current) =>
      current?.map((p) =>
        p.notificationType === pref.notificationType && p.channel === pref.channel ? { ...p, isEnabled: pref.isEnabled } : p,
      ),
    )

  const toggle = async (notificationType: NotificationType, channel: NotificationChannel, isEnabled: boolean) => {
    setLocal({ notificationType, channel, isEnabled })
    try {
      setLocal(await notificationApi.updateNotificationPreference({ notificationType, channel, isEnabled }))
    } catch (error) {
      console.warn('[notifications] Could not save the preference', error)
      setLocal({ notificationType, channel, isEnabled: !isEnabled })
      showToast({ type: 'error', title: 'Could not save your setting', message: 'Please try again in a moment.' })
    }
  }

  return (
    <section aria-label="Notification settings" className="flex flex-col gap-4">
      <p className="m-0 text-sm text-muted">
        Choose how Nexus tells you about each event. Changes are saved right away.
      </p>
      {GROUPS.map((group) => {
        // Chỉ hiện loại BE có trả cài đặt (BE chưa có loại mới, vd Flash Deal của seller, thì không hiện công tắc
        // để bấm rồi bị BE từ chối); nhóm không còn loại nào thì ẩn luôn
        const types = (Object.keys(NOTIFICATION_TYPE_INFO) as NotificationType[]).filter(
          (type) => NOTIFICATION_TYPE_INFO[type].group === group && knownTypes.has(type),
        )
        if (types.length === 0) return null
        return (
          <div key={group} className="overflow-hidden rounded border border-line bg-surface">
            <div className="grid grid-cols-[minmax(0,1fr)_72px_72px] items-center gap-2 border-b border-line bg-canvas/60 px-4 py-2.5 text-xs font-semibold text-muted">
              <span className="text-sm text-ink">{NOTIFICATION_GROUP_LABEL[group]}</span>
              {CHANNELS.map((c) => (
                <span key={c.channel} className="text-center">
                  {c.label}
                </span>
              ))}
            </div>
            <ul className="m-0 list-none divide-y divide-line p-0">
              {types.map((type) => {
                const mandatory = MANDATORY_NOTIFICATION_TYPES.includes(type)
                const label = NOTIFICATION_TYPE_INFO[type].label
                return (
                  <li key={type} className="grid grid-cols-[minmax(0,1fr)_72px_72px] items-center gap-2 px-4 py-2.5">
                    <span className="flex min-w-0 flex-col">
                      <span className="text-sm text-ink">{label}</span>
                      {mandatory && <span className="text-[11px] text-muted">Always on for your account safety</span>}
                    </span>
                    {CHANNELS.map((c) => {
                      const on = mandatory || (enabled.get(keyOf(type, c.channel)) ?? true)
                      return (
                        <span key={c.channel} className="flex justify-center">
                          <Switch
                            checked={on}
                            disabled={mandatory}
                            label={`${c.label} notifications: ${label}`}
                            onChange={(next) => void toggle(type, c.channel, next)}
                          />
                        </span>
                      )
                    })}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </section>
  )
}

function Switch({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean
  disabled?: boolean
  label: string
  onChange: (next: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full border-0 transition-colors focus-visible:ring-2 focus-visible:ring-action/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60',
        checked ? 'bg-action' : 'bg-line',
      )}
    >
      <span
        className={cn(
          'inline-block size-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none',
          checked ? 'translate-x-[18px]' : 'translate-x-0.5',
        )}
      />
    </button>
  )
}
