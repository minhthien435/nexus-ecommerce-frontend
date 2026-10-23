import { LogoMark } from '@/components/common/Logo'
import { cn } from '@/lib/utils'

interface NexusLoaderProps {
  size?: number
  className?: string
  fullScreen?: boolean
}

export default function NexusLoader({
  size = 48,
  className,
  fullScreen = false,
}: NexusLoaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center select-none',
        fullScreen ? 'min-h-[60vh] w-full' : 'py-16',
        className,
      )}
    >
      <div className="relative flex flex-col items-center justify-center">
        <div className="animate-spin-y text-brand">
          <LogoMark size={size} />
        </div>
        {/* Soft shadow beneath rotating logo */}
        <div className="w-8 h-1 bg-brand/20 rounded-full blur-[1px] animate-pulse mt-2.5" />
      </div>
    </div>
  )
}

