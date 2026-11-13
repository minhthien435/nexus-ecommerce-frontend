// Thẻ <model-viewer> của @google/model-viewer (Web Component) dùng trong JSX: khai báo các thuộc tính FE dùng
// để `tsc` không báo lỗi. Thuộc tính boolean của Web Component truyền chuỗi rỗng ("") là bật.
import type { DetailedHTMLProps, HTMLAttributes } from 'react'

type ModelViewerAttributes = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
  src?: string
  alt?: string
  poster?: string
  loading?: 'auto' | 'lazy' | 'eager'
  reveal?: 'auto' | 'manual'
  'camera-controls'?: ''
  'auto-rotate'?: ''
  'auto-rotate-delay'?: string
  'rotation-per-second'?: string
  'shadow-intensity'?: string
  'touch-action'?: 'pan-y' | 'pan-x' | 'none'
  'interaction-prompt'?: 'auto' | 'none'
  exposure?: string
  ar?: ''
}

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      'model-viewer': ModelViewerAttributes
    }
  }
}
