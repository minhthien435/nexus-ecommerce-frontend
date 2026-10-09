import { useRef, useState } from 'react'
import './HeroVideo.css'

// Video giới thiệu Nexus (dựng bằng HyperFrames, file gốc ở THUC_TAP/video-restyle/nexus-studio-restyle.mp4).
// Bản trong public/videos đã nén còn khoảng 2MB. Tự chạy, tắt tiếng, lặp lại; có nút dừng và bật tiếng.
const VIDEO = {
  webm: '/videos/nexus-hero.webm',
  mp4: '/videos/nexus-hero.mp4',
  poster: '/videos/nexus-hero-poster.jpg',
}

export default function HeroVideo() {
  const videoRef = useRef(null)
  const [playing, setPlaying] = useState(true)
  const [muted, setMuted] = useState(true)

  const togglePlay = () => {
    const video = videoRef.current
    if (video.paused) video.play()
    else video.pause()
  }

  const toggleSound = () => {
    const video = videoRef.current
    video.muted = !video.muted
    setMuted(video.muted)
    // Bật tiếng khi video đang dừng thì phát luôn để người dùng nghe được
    if (!video.muted && video.paused) video.play()
  }

  return (
    <div className="hero-video">
      <video
        ref={videoRef}
        className="hero-video__media"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        poster={VIDEO.poster}
        aria-label="Nexus product film: discover products, add to cart and win live auctions"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      >
        <source src={VIDEO.webm} type="video/webm" />
        <source src={VIDEO.mp4} type="video/mp4" />
      </video>

      <div className="hero-video__controls">
        <button
          type="button"
          className="hero-video__btn"
          onClick={togglePlay}
          aria-label={playing ? 'Pause video' : 'Play video'}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            {playing ? 'pause' : 'play_arrow'}
          </span>
        </button>
        <button
          type="button"
          className="hero-video__btn"
          onClick={toggleSound}
          aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
          aria-pressed={!muted}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            {muted ? 'volume_off' : 'volume_up'}
          </span>
        </button>
      </div>
    </div>
  )
}
