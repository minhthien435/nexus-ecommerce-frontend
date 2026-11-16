import { lazy, Suspense, useRef, useState, type ChangeEvent } from 'react'
import { mediaApi, sellerProductsApi, toApiError } from '@/api'
import { MAX_MODEL_3D_BYTES } from '@/api/media.api'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

// Thư viện 3D (model-viewer + three.js) chỉ tải khi có file để xem trước
const ModelViewer3D = lazy(() => import('@/components/auction/ModelViewer3D'))
import { IMAGE_UPLOAD_MAX_BYTES, IMAGE_UPLOAD_TYPES } from '@/constants/media'
import { useToast } from '@/hooks/useToast'
import type { SellerProduct } from '@/types'

/** Cần ít nhất bấy nhiêu ảnh thì trang đấu giá mới cho xoay 360° (AuctionShowcase360) */
const MIN_SPIN_FRAMES = 8
const MAX_SPIN_FRAMES = 72
const SPIN_TYPES: readonly string[] = IMAGE_UPLOAD_TYPES.filter((t) => t !== 'image/gif')
const CARD = 'flex flex-col gap-4 rounded border border-line bg-surface p-4 sm:p-6'

const asString = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null)
const asStrings = (value: unknown) =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0) : []
const fileName = (url: string) => decodeURIComponent(url.split('?')[0].split('/').pop() ?? url)
const mb = (bytes: number) => `${Math.round((bytes / 1024 / 1024) * 10) / 10} MB`

// Khung "3D & 360° view" ở form sửa sản phẩm (A7). Người mua xem ở trang phiên đấu giá: file .glb thì xoay mọi hướng,
// bộ ảnh chụp quanh sản phẩm (8 ảnh trở lên, theo thứ tự góc) thì kéo để xoay. Lưu riêng với form chính:
// gửi `attributes` đã GỘP với attributes cũ, vì BE thay cả object (không gộp là mất thông số khác).
// Không cập nhật sản phẩm của trang (form chính dùng enableReinitialize, đổi sản phẩm là mất chỉnh sửa chưa lưu):
// khung này tự giữ attributes đã lưu gần nhất.
export default function ProductMedia360Section({ product }: { product: SellerProduct }) {
  const { showToast } = useToast()
  const [attributes, setAttributes] = useState(product.attributes)
  const saved = { model: asString(attributes?.model3dUrl), spin: asStrings(attributes?.spinImages) }
  const [model, setModel] = useState(saved.model)
  const [spin, setSpin] = useState(saved.spin)
  const [busy, setBusy] = useState<'model' | 'spin' | 'save' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [linkDraft, setLinkDraft] = useState('')
  // Link .glb xem trước bị lỗi (nhớ theo link: đổi file khác thì thử lại)
  const [previewFailed, setPreviewFailed] = useState<string | null>(null)
  const modelInput = useRef<HTMLInputElement>(null)
  const spinInput = useRef<HTMLInputElement>(null)
  const dirty = model !== saved.model || JSON.stringify(spin) !== JSON.stringify(saved.spin)

  const pickModel = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.glb')) return setError('Choose a .glb file (glTF Binary).')
    if (file.size > MAX_MODEL_3D_BYTES) return setError(`The 3D file is ${mb(file.size)}. The limit is ${mb(MAX_MODEL_3D_BYTES)}.`)
    setError(null)
    setBusy('model')
    try {
      setModel((await mediaApi.uploadModel3d(file)).url)
    } catch (e) {
      console.warn('[seller] 3D upload failed', e)
      setError('Could not upload the 3D file. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  const pickSpin = async (event: ChangeEvent<HTMLInputElement>) => {
    // Ảnh chụp quanh sản phẩm thường đặt tên theo thứ tự (01.jpg, 02.jpg…): sắp theo tên để đúng góc
    const files = [...(event.target.files ?? [])].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    event.target.value = ''
    if (files.length === 0) return
    const bad = files.find((f) => !SPIN_TYPES.includes(f.type) || f.size > IMAGE_UPLOAD_MAX_BYTES)
    if (bad) return setError(`${bad.name}: use JPG, PNG or WebP photos up to ${mb(IMAGE_UPLOAD_MAX_BYTES)} each.`)
    if (files.length > MAX_SPIN_FRAMES) return setError(`Choose up to ${MAX_SPIN_FRAMES} photos.`)
    setError(null)
    setBusy('spin')
    try {
      const urls: string[] = []
      for (const file of files) urls.push((await mediaApi.uploadImage(file, 'products')).url)
      setSpin(urls)
    } catch (e) {
      console.warn('[seller] 360 photo upload failed', e)
      setError('Could not upload all photos. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  const save = async () => {
    setBusy('save')
    setError(null)
    try {
      const next: Record<string, unknown> = { ...(attributes ?? {}) }
      if (model) next.model3dUrl = model
      else delete next.model3dUrl
      if (spin.length) next.spinImages = spin
      else delete next.spinImages
      const updated = await sellerProductsApi.updateProduct(product.id, { attributes: next })
      setAttributes(updated.attributes ?? next)
      showToast({ type: 'success', title: '3D & 360° view saved', message: product.name })
    } catch (e) {
      const apiError = toApiError(e)
      console.warn('[seller] Saving 3D / 360 media failed', apiError)
      setError('Could not save. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className={CARD} aria-labelledby="media360-h">
      <div className="flex flex-col gap-1">
        <h2 id="media360-h" className="m-0 text-base font-semibold">
          3D &amp; 360° view <span className="text-xs font-normal text-muted">(optional, shown on auction pages)</span>
        </h2>
        <p className="m-0 text-xs text-muted">
          Let bidders turn the item around before they bid. Add a 3D model, or a set of photos taken all the way around it.
        </p>
      </div>

      {/* File 3D */}
      <div className="flex flex-col gap-2 rounded border border-line p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Icon name="view_in_ar" className="text-[20px] text-action" />
            3D model
          </span>
          <div className="flex gap-2">
            {model && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setModel(null)} disabled={busy !== null}>
                <Icon name="delete" className="text-[18px]" />
                Remove
              </Button>
            )}
            <Button type="button" variant="secondary" size="sm" onClick={() => modelInput.current?.click()} disabled={busy !== null}>
              <Icon
                name={busy === 'model' ? 'progress_activity' : 'upload_file'}
                className={busy === 'model' ? 'animate-spin text-[18px]' : 'text-[18px]'}
              />
              {busy === 'model' ? 'Uploading…' : model ? 'Replace' : 'Upload .glb'}
            </Button>
          </div>
        </div>
        <p className="m-0 text-xs break-all text-muted">
          {model ? fileName(model) : `No 3D model yet. One .glb file, up to ${mb(MAX_MODEL_3D_BYTES)}.`}
        </p>
        <input ref={modelInput} type="file" accept=".glb,model/gltf-binary" className="sr-only" tabIndex={-1} onChange={(e) => void pickModel(e)} />

        {/* Hoặc dán link .glb có sẵn (https) */}
        {!model && (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              const url = linkDraft.trim()
              if (!/^https:\/\/\S+\.glb(\?\S*)?$/i.test(url)) return setError('Paste an https link that ends with .glb.')
              setError(null)
              setModel(url)
              setLinkDraft('')
            }}
          >
            <Input
              value={linkDraft}
              onChange={(e) => setLinkDraft(e.target.value)}
              placeholder="…or paste a link to a .glb file (https://…)"
              aria-label="Link to a .glb file"
              disabled={busy !== null}
              className="h-9 text-xs"
            />
            <Button type="submit" variant="secondary" size="sm" disabled={busy !== null || !linkDraft.trim()}>
              Use link
            </Button>
          </form>
        )}

        {/* Xem trước: xoay thử trước khi lưu (thư viện 3D chỉ tải khi có file) */}
        {model && (
          <div className="relative aspect-video w-full overflow-hidden rounded border border-line bg-canvas">
            {previewFailed === model ? (
              <p role="alert" className="m-0 flex size-full items-center justify-center gap-1 p-4 text-center text-xs text-danger">
                <Icon name="error" className="text-[16px]" />
                This 3D file could not be opened. Check that it is a valid .glb file.
              </p>
            ) : (
              <Suspense fallback={<div className="skeleton size-full" />}>
                <ModelViewer3D key={model} src={model} alt={`${product.name} 3D preview`} onError={() => setPreviewFailed(model)} />
              </Suspense>
            )}
          </div>
        )}
      </div>

      {/* Bộ ảnh xoay */}
      <div className="flex flex-col gap-2 rounded border border-line p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Icon name="360" className="text-[20px] text-action" />
            360° photos
          </span>
          <div className="flex gap-2">
            {spin.length > 0 && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setSpin([])} disabled={busy !== null}>
                <Icon name="delete" className="text-[18px]" />
                Remove
              </Button>
            )}
            <Button type="button" variant="secondary" size="sm" onClick={() => spinInput.current?.click()} disabled={busy !== null}>
              <Icon
                name={busy === 'spin' ? 'progress_activity' : 'add_photo_alternate'}
                className={busy === 'spin' ? 'animate-spin text-[18px]' : 'text-[18px]'}
              />
              {busy === 'spin' ? 'Uploading…' : spin.length ? 'Replace photos' : 'Choose photos'}
            </Button>
          </div>
        </div>
        <p className="m-0 text-xs text-muted">
          {spin.length === 0
            ? `Take ${MIN_SPIN_FRAMES}–36 photos while turning the item, name them in order (01.jpg, 02.jpg…) and choose them all at once.`
            : spin.length < MIN_SPIN_FRAMES
              ? `${spin.length} photos. Add at least ${MIN_SPIN_FRAMES} so buyers can turn the item.`
              : `${spin.length} photos, in this order.`}
        </p>
        {spin.length > 0 && (
          <ul className="m-0 flex list-none gap-1.5 overflow-x-auto p-0 pb-1">
            {spin.map((url, i) => (
              <li key={`${url}-${i}`} className="size-12 shrink-0 overflow-hidden rounded border border-line bg-canvas">
                <img src={url} alt={`360° photo ${i + 1}`} className="size-full object-cover" />
              </li>
            ))}
          </ul>
        )}
        <input
          ref={spinInput}
          type="file"
          multiple
          accept={SPIN_TYPES.join(',')}
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => void pickSpin(e)}
        />
      </div>

      {error && (
        <p role="alert" className="m-0 flex items-center gap-1 text-xs font-medium text-danger">
          <Icon name="error" className="text-[16px]" />
          {error}
        </p>
      )}

      <div className="flex justify-end">
        <Button type="button" onClick={() => void save()} disabled={!dirty || busy !== null}>
          {busy === 'save' ? 'Saving…' : 'Save 3D & 360° view'}
        </Button>
      </div>
    </section>
  )
}
