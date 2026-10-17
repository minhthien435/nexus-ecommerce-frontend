import { useEffect, useRef, useState, type TouchEvent } from 'react'
import { Link } from 'react-router'
import Icon from '@/components/common/Icon'
import { ROUTES } from '@/constants/routes'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'

const AUTOPLAY_MS = 5000
const SWIPE_THRESHOLD_PX = 40

// Banner quảng cáo. Nội dung bám theo dữ liệu mock (flash deals tới 50%, đấu giá đồng hồ đang live).
const SLIDES = [
  {
    tag: 'FLASH SALE',
    title: 'Up to 50% off audio gear',
    text: 'Sony, Bose, Marshall and more. Limited stock, ends tonight.',
    cta: 'Shop the sale',
    href: `${ROUTES.home}#deals`,
    image: '/mock-images/sony-wh1000xm5-silver.jpg',
    className: 'bg-brand text-white',
  },
  {
    tag: 'LIVE NOW',
    title: 'Vintage watches under the hammer',
    text: 'Seiko, Omega and Rolex. A bid in the last 30 seconds adds 60 seconds.',
    cta: 'View live auctions',
    href: `${ROUTES.home}#auctions`,
    image: '/mock-images/seiko-6139-pogue.jpg',
    className: 'bg-ink text-white',
  },
  {
    tag: 'FOR SELLERS',
    title: 'Start selling on Nexus',
    text: 'List products in minutes, host your own auctions and get paid safely after delivery.',
    cta: 'Open your shop',
    href: ROUTES.seller,
    image: '/mock-images/bat-trang-tea-set.jpg',
    className: 'bg-action text-white',
  },
]

const ARROW =
  'absolute top-1/2 z-[1] grid size-9 -translate-y-1/2 place-items-center rounded-full border border-line bg-white/90 text-ink transition-colors duration-200 hover:text-action max-sm:hidden'

// Banner tự trượt mỗi 5 giây. Dừng khi rê chuột / focus vào banner, hoặc khi bật giảm chuyển động.
export default function PromoCarousel({ className }: { className?: string }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const reducedMotion = usePrefersReducedMotion()

  useEffect(() => {
    if (paused || reducedMotion) return undefined
    const timer = setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), AUTOPLAY_MS)
    return () => clearTimeout(timer)
  }, [index, paused, reducedMotion])

  const go = (step: number) => setIndex((i) => (i + step + SLIDES.length) % SLIDES.length)

  // Vuốt trái / phải trên điện thoại để chuyển banner
  const touchStartX = useRef<number | null>(null)
  const handleTouchStart = (e: TouchEvent) => {
    touchStartX.current = e.touches[0].clientX
  }
  const handleTouchEnd = (e: TouchEvent) => {
    if (touchStartX.current == null) return
    const deltaX = e.changedTouches[0].clientX - touchStartX.current
    if (Math.abs(deltaX) > SWIPE_THRESHOLD_PX) go(deltaX < 0 ? 1 : -1)
    touchStartX.current = null
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Promotions"
      className={cn('page-container', className)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="relative overflow-hidden rounded" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {SLIDES.map((slide, i) => (
            <div
              key={slide.title}
              className="w-full shrink-0"
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${SLIDES.length}`}
              aria-hidden={i !== index}
              inert={i !== index}
            >
              <div className={cn('grid min-h-[240px] items-center sm:grid-cols-[1fr_minmax(0,360px)]', slide.className)}>
                <div className="px-6 py-8 sm:px-16">
                  <span className="rounded bg-white/90 px-2 py-0.5 text-xs font-bold text-action">{slide.tag}</span>
                  <h3 className="mt-3 mb-0 text-2xl leading-tight font-bold sm:text-[30px]">{slide.title}</h3>
                  <p className="mt-2 mb-0 max-w-[520px] text-[15px] opacity-90">{slide.text}</p>
                  {slide.href.includes('#') ? (
                    <Button asChild variant="white" className="mt-4">
                      <a href={slide.href}>
                        {slide.cta}
                      </a>
                    </Button>
                  ) : (
                    <Button asChild variant="white" className="mt-4">
                      <Link to={slide.href}>
                        {slide.cta}
                      </Link>
                    </Button>
                  )}
                </div>
                <img src={slide.image} alt="" className="h-full max-h-[260px] w-full object-cover max-sm:hidden" />
              </div>
            </div>
          ))}
        </div>

        <button type="button" className={cn(ARROW, 'left-3')} onClick={() => go(-1)} aria-label="Previous promotion">
          <Icon name="chevron_left" />
        </button>
        <button type="button" className={cn(ARROW, 'right-3')} onClick={() => go(1)} aria-label="Next promotion">
          <Icon name="chevron_right" />
        </button>
      </div>

      <div className="mt-3 flex justify-center gap-1.5">
        {SLIDES.map((slide, i) => (
          <button
            key={slide.title}
            type="button"
            onClick={() => setIndex(i)}
            aria-label={`Go to promotion ${i + 1}`}
            aria-current={i === index}
            className={cn(
              'h-2 rounded-full border-0 p-0 transition-all duration-200',
              i === index ? 'w-6 bg-action' : 'w-2 bg-line hover:bg-muted',
            )}
          />
        ))}
      </div>
    </section>
  )
}
