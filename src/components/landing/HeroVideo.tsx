import { useTranslation } from 'react-i18next'
import { useRef, useState } from 'react'
import Icon from '@/components/common/Icon'

// Video giới thiệu Nexus (dựng bằng HyperFrames, file gốc ở THUC_TAP/video-restyle/nexus-studio-restyle.mp4).
// Bản trong public/videos đã nén còn khoảng 2MB. Tự chạy, tắt tiếng, lặp lại; có nút dừng và bật tiếng.
const VIDEO = {
  webm: '/videos/nexus-hero.webm',
  mp4: '/videos/nexus-hero.mp4',
  poster: '/videos/nexus-hero-poster.jpg',
}

const CONTROL =
  'grid size-9 place-items-center rounded border border-line bg-white/90 text-ink transition-colors duration-200 hover:border-action hover:text-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action'

export default function HeroVideo() {
  const { t } = useTranslation('landing')
  const videoRef = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(true)
  const [muted, setMuted] = useState(true)

  const togglePlay = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) video.play()
    else video.pause()
  }

  const toggleSound = () => {
    const video = videoRef.current
    if (!video) return
    video.muted = !video.muted
    setMuted(video.muted)
    // Bật tiếng khi video đang dừng thì phát luôn để người dùng nghe được
    if (!video.muted && video.paused) video.play()
  }

  return (
    <div className="relative mx-auto aspect-video w-full overflow-hidden rounded border border-line bg-canvas max-lg:max-w-[720px]">
      <video
        ref={videoRef}
        className="block size-full object-cover"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        poster={VIDEO.poster}
        aria-label={t('video.label')}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      >
        <source src={VIDEO.webm} type="video/webm" />
        <source src={VIDEO.mp4} type="video/mp4" />
      </video>

      <div className="absolute right-3 bottom-3 flex gap-2">
        <button
          type="button"
          className={CONTROL}
          onClick={togglePlay}
          aria-label={playing ? t('video.pause') : t('video.play')}
        >
          <Icon name={playing ? 'pause' : 'play_arrow'} className="text-[20px]" />
        </button>
        <button
          type="button"
          className={CONTROL}
          onClick={toggleSound}
          aria-label={muted ? t('video.soundOn') : t('video.soundOff')}
          aria-pressed={!muted}
        >
          <Icon name={muted ? 'volume_off' : 'volume_up'} className="text-[20px]" />
        </button>
      </div>
    </div>
  )
}
