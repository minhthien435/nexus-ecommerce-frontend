import plugin from 'tailwindcss/plugin'

// Tailwind v4 không export kiểu Config, lấy lại từ tham số thứ 2 của plugin()
type Config = NonNullable<Parameters<typeof plugin>[1]>

/*
 * Cấu hình Tailwind của dự án, nạp vào src/styles/index.css bằng @config.
 * Design token lấy từ DESIGN.md của Stitch. Mỗi màu dùng được 2 cách:
 *   class Tailwind:  bg-brand, text-action, text-price, border-line, text-muted, bg-canvas...
 *   biến CSS:        var(--color-brand), var(--color-action)...
 */
const palette = {
  brand: '#f26a21', // cam thương hiệu, cho mảng màu lớn
  brandTint: '#fff4ed',
  brandLine: '#fdd5bf',
  action: '#c2410c', // nút bấm, chữ cam nhỏ
  actionHover: '#9a3412',
  price: '#dc2626', // giá, giảm giá
  amber: '#f59e0b', // chip đếm ngược đấu giá
  canvas: '#f5f5f5', // nền trang
  surface: '#ffffff',
  line: '#e5e7eb', // viền 1px
  ink: '#111827', // chữ chính
  muted: '#636b76', // chữ phụ: >= 4.5:1 cả trên nền canvas (#6b7280 chỉ 4.43)
  danger: '#dc2626',
}

// Cỡ chữ mặc định của Tailwind nhưng chiều cao dòng luôn 1.5 như phần còn lại của trang (body)
const fontSize = Object.fromEntries(
  Object.entries({ xs: '0.75rem', sm: '0.875rem', base: '1rem', lg: '1.125rem', xl: '1.25rem', '2xl': '1.5rem' }).map(
    ([name, size]) => [name, [size, '1.5']],
  ),
)

export default {
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      fontSize,
      // Mốc màn hình (mobile-first): xs > 480px, sm > 640px (tablet), md > 900px, lg > 1100px (desktop)
      screens: { xs: '481px', sm: '641px', md: '901px', lg: '1101px' },
      colors: {
        brand: { DEFAULT: palette.brand, tint: palette.brandTint, line: palette.brandLine },
        action: { DEFAULT: palette.action, hover: palette.actionHover, active: palette.actionHover },
        price: { DEFAULT: palette.price, red: palette.price },
        amber: { DEFAULT: palette.amber, ink: '#1f2937', 'on-white': '#b45309' },
        canvas: palette.canvas,
        // surface-container-* lấy từ bảng màu Material trong DESIGN.md, trang giỏ hàng đang dùng
        surface: {
          DEFAULT: palette.surface,
          secondary: '#f3f3f3',
          container: { DEFAULT: '#eeeeee', low: '#f3f3f3', high: '#e8e8e8' },
        },
        tertiary: '#006492',
        line: palette.line,
        ink: palette.ink,
        muted: { DEFAULT: palette.muted, foreground: palette.muted },
        success: '#15803d', // xanh đủ tương phản (5:1) cho cả chữ xanh lẫn chữ trắng trên nền xanh
        danger: palette.danger,

        // Tên cũ các trang Auth đang dùng: text-text, text-text-secondary, border-border, bg-bg
        text: { DEFAULT: palette.ink, secondary: palette.muted },
        bg: palette.canvas,

        // Tên màu component shadcn/ui dùng (src/components/ui), trỏ về token của dự án
        background: palette.surface,
        foreground: palette.ink,
        border: palette.line,
        input: palette.line,
        ring: palette.action,
        primary: { DEFAULT: palette.action, foreground: palette.surface },
        secondary: { DEFAULT: palette.surface, foreground: palette.ink },
        accent: { DEFAULT: palette.brandTint, foreground: palette.action },
        destructive: { DEFAULT: palette.danger, foreground: palette.surface },
        popover: { DEFAULT: palette.surface, foreground: palette.ink },
        card: { DEFAULT: palette.surface, foreground: palette.ink },
      },
      animation: {
        'live-pulse': 'live-pulse 1.6s ease-in-out infinite',
        skeleton: 'live-pulse 1.4s ease-in-out infinite',
        'toast-in': 'toast-in 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        // Thanh thời gian dưới toast: thời lượng lấy từ biến --toast-duration
        'toast-progress': 'toast-progress var(--toast-duration, 4000ms) linear forwards',
        'fade-in': 'fade-in 180ms ease-out',
        float: 'float 6s ease-in-out infinite',
        'path-pulse': 'path-pulse 7s linear infinite',
        'price-flash': 'price-flash 900ms ease-out',
        marquee: 'marquee 40s linear infinite',
      },
      keyframes: {
        'live-pulse': { '50%': { opacity: '0.35' } },
        'toast-in': { from: { opacity: '0', transform: 'translateX(16px) scale(0.98)' } },
        'toast-progress': { from: { transform: 'scaleX(1)' }, to: { transform: 'scaleX(0)' } },
        'fade-in': { from: { opacity: '0' } },
        float: { '50%': { transform: 'translateY(-8px)' } },
        'path-pulse': { to: { strokeDashoffset: '-1000' } },
        // Dải chữ chạy: nội dung được nhân đôi, chạy hết một nửa thì lặp lại liền mạch
        marquee: { to: { transform: 'translateX(-50%)' } },
        'price-flash': { from: { background: '#fef3c7' } },
      },
    },
  },
  plugins: [
    plugin(({ addBase, addComponents }) => {
      // Lớp nền tối giản, thay cho preflight (reset mặc định của Tailwind) đang tắt trong index.css
      addBase({
        ':root': Object.fromEntries(
          Object.entries(palette).map(([name, value]) => [`--color-${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, value]),
        ),
        '*, *::before, *::after': { boxSizing: 'border-box' },
        html: { scrollBehavior: 'smooth' },
        body: {
          margin: '0',
          fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          fontSize: '14px',
          lineHeight: '1.5',
          color: palette.ink,
          background: palette.canvas,
          '-webkit-font-smoothing': 'antialiased',
        },
        img: { display: 'block', maxWidth: '100%' },
        a: { color: 'inherit', textDecoration: 'none' },
        button: { font: 'inherit', cursor: 'pointer', background: 'transparent', border: 'none', padding: '0' },
        '@media (prefers-reduced-motion: reduce)': {
          html: { scrollBehavior: 'auto' },
          '*, *::before, *::after': {
            animationDuration: '0.01ms !important',
            animationIterationCount: '1 !important',
            transitionDuration: '0.01ms !important',
          },
        },
        // Tắt nút xem mật khẩu mặc định của Edge / WebKit để không bị 2 con mắt
        'input::-ms-reveal, input::-ms-clear': { display: 'none !important' },
        'input::-webkit-credentials-auto-fill-button, input::-webkit-contacts-auto-fill-button': {
          visibility: 'hidden !important',
          pointerEvents: 'none !important',
          position: 'absolute !important',
          right: '0 !important',
        },
      })

      addComponents({
        // Khung nội dung: rộng tối đa 1280px, lề 16px (thay cho "container" của Tailwind vốn đổi theo mốc màn hình)
        '.page-container': { width: '100%', maxWidth: '1280px', marginInline: 'auto', paddingInline: '16px' },
        '.live-dot': {
          width: '0.5rem',
          height: '0.5rem',
          flexShrink: '0',
          borderRadius: '9999px',
          background: palette.danger,
          animation: 'live-pulse 1.6s ease-in-out infinite',
        },
        '.skeleton': { borderRadius: '0.25rem', background: palette.line, animation: 'live-pulse 1.4s ease-in-out infinite' },
        // Icon Material Symbols (font tải trong index.html), chỉnh cỡ bằng text-[18px]... Xem components/common/Icon.tsx
        '.icon': {
          display: 'inline-block',
          fontFamily: "'Material Symbols Outlined'",
          fontSize: '24px',
          fontStyle: 'normal',
          fontWeight: 'normal',
          lineHeight: '1',
          letterSpacing: 'normal',
          textTransform: 'none',
          whiteSpace: 'nowrap',
          wordWrap: 'normal',
          direction: 'ltr',
          fontFeatureSettings: "'liga'",
          '-webkit-font-smoothing': 'antialiased',
        },
      })
    }),
  ],
} satisfies Config
