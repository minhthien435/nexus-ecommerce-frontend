import { useRef, useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { catalogApi, productImportApi, toApiError } from '@/api'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { MIN_SKU_PRICE } from '@/constants/business'
import { BULK_IMPORT_COLUMNS, BULK_IMPORT_MAX_BYTES } from '@/constants/shop'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { BulkImportResult } from '@/types'
import { buildCategoryList, buildImportTemplate, downloadText, leafCategories, parseCsv } from '@/utils/csv'
import { formatVND } from '@/utils/format'

interface BulkImportModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Đóng khung sau khi đã nhập được ít nhất 1 sản phẩm: trang tải lại danh sách để hiện sản phẩm mới */
  onImported: () => void
}

const PREVIEW_ROWS = 5
const formatSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`)
const COLUMNS = BULK_IMPORT_COLUMNS as readonly string[]

const FILE_ERROR_KEYS = new Set(['INVALID_CSV', 'EMPTY_CSV', 'ACTIVE_SHOP_REQUIRED', 'INVALID_FILE_TYPE'])

// Seller nhập nhiều sản phẩm bằng file CSV (kế hoạch Seller Shop, giai đoạn 6):
// tải file mẫu → chọn / kéo thả file → xem trước 5 dòng → nhập → báo dòng thành công và dòng lỗi.
export default function BulkImportModal({ open, onOpenChange, onImported }: BulkImportModalProps) {
  const { t, i18n } = useTranslation('seller')
  const { showToast } = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<{ header: string[]; rows: string[][] } | null>(null)
  const [fileError, setFileError] = useState<{ key: string; params?: Record<string, string | number> } | null>(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState<BulkImportResult | null>(null)
  // Khoá bấm "Import" 2 lần trước khi nút kịp khoá
  const submitting = useRef(false)

  // Chỉ tải danh mục khi mở khung: lấy mã danh mục lá cho file mẫu và file tra mã
  const categories = useAsync(() => (open ? catalogApi.getCategories() : Promise.resolve(null)), [open])
  const leaves = categories.data ? leafCategories(categories.data, i18n.language) : []

  // BE nhận đúng 14 cột theo đúng thứ tự, khác 1 chút là từ chối cả file
  const missing = preview ? COLUMNS.filter((column) => !preview.header.includes(column)) : []
  const extra = preview ? preview.header.filter((column) => !COLUMNS.includes(column)) : []
  const wrongOrder = !!preview && !missing.length && !extra.length && preview.header.join(',') !== COLUMNS.join(',')
  const headerProblem = missing.length > 0 || extra.length > 0 || wrongOrder

  const reset = () => {
    setFile(null)
    setPreview(null)
    setFileError(null)
    setResult(null)
  }

  const close = (next: boolean) => {
    if (next || uploading) return
    if (result && result.importedCount > 0) onImported()
    onOpenChange(false)
    reset()
  }

  const pick = async (picked: File | undefined) => {
    if (!picked) return
    setResult(null)
    if (!/\.csv$/i.test(picked.name)) {
      return void (setFile(null), setPreview(null), setFileError({ key: 'products.bulkImport.wrongExtension' }))
    }
    if (picked.size > BULK_IMPORT_MAX_BYTES) {
      return void (setFile(null), setPreview(null), setFileError({ key: 'products.bulkImport.tooBig', params: { size: formatSize(picked.size) } }))
    }
    // Chỉ đọc vài dòng đầu để xem trước, cả file do BE đọc
    const parsed = parseCsv(await picked.slice(0, 64 * 1024).text(), PREVIEW_ROWS)
    setFile(picked)
    setPreview(parsed)
    setFileError(parsed.header.length ? null : { key: 'products.bulkImport.emptyFile' })
  }

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragging(false)
    void pick(event.dataTransfer.files[0])
  }

  const upload = async () => {
    if (!file || headerProblem || submitting.current) return
    submitting.current = true
    setUploading(true)
    try {
      const imported = await productImportApi.importProducts(file)
      setResult(imported)
      if (imported.importedCount > 0) {
        showToast({
          type: 'success',
          title: t('products.bulkImport.savedToastTitle', { count: imported.importedCount }),
          message: file.name,
        })
      }
    } catch (e) {
      const error = toApiError(e)
      const msg = FILE_ERROR_KEYS.has(error.errorCode) ? t(`products.bulkImport.fileErrors.${error.errorCode}` as never) : error.message
      showToast({ type: 'error', title: t('products.bulkImport.uploadErrorTitle'), message: msg })
    } finally {
      submitting.current = false
      setUploading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t('products.bulkImport.title')}</DialogTitle>
          <DialogDescription>{t('products.bulkImport.description')}</DialogDescription>
        </DialogHeader>

        {result ? (
          <ImportResult result={result} />
        ) : (
          <div className="flex flex-col gap-4">
            <section aria-labelledby="import-step-1" className="flex flex-col gap-2 rounded border border-line p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h3 id="import-step-1" className="m-0 text-sm font-semibold">
                  {t('products.bulkImport.step1Title')}
                </h3>
                <p className="m-0 text-xs text-muted">
                  {t('products.bulkImport.step1Desc', { minPrice: formatVND(MIN_SKU_PRICE) })}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => downloadText(buildImportTemplate(leaves[0]?.id), 'nexus-products-template.csv')}>
                  <Icon name="download" className="text-[18px]" />
                  {t('products.bulkImport.downloadTemplate')}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!categories.data}
                  onClick={() => categories.data && downloadText(buildCategoryList(categories.data, i18n.language), 'nexus-category-ids.csv')}
                >
                  <Icon name="download" className="text-[18px]" />
                  {t('products.bulkImport.categoryIds')}
                </Button>
              </div>
            </section>

            <section aria-labelledby="import-step-2" className="flex flex-col gap-2">
              <h3 id="import-step-2" className="m-0 text-sm font-semibold">
                {t('products.bulkImport.step2Title')}
              </h3>
              <label
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragging(true)
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                className={cn(
                  'flex cursor-pointer flex-col items-center gap-1 rounded border-2 border-dashed px-4 py-6 text-center transition-colors',
                  dragging ? 'border-action bg-brand-tint' : 'border-line hover:border-action',
                )}
              >
                <Icon name="upload_file" className="text-[32px] text-action" />
                {file ? (
                  <span className="text-sm font-semibold break-all">
                    {file.name} <span className="font-normal text-muted">({formatSize(file.size)})</span>
                  </span>
                ) : (
                  <span className="text-sm font-semibold">{t('products.bulkImport.dropPrompt')}</span>
                )}
                <span className="text-xs text-muted">{file ? t('products.bulkImport.chooseAnother') : t('products.bulkImport.limitHint')}</span>
                <input
                  ref={inputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="sr-only"
                  onChange={(e) => {
                    void pick(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </label>
              {fileError && (
                <p role="alert" className="m-0 text-xs font-medium text-danger">
                  {fileError.params ? t(fileError.key as never, fileError.params) : t(fileError.key as never)}
                </p>
              )}
            </section>

            {preview && preview.header.length > 0 && (
              <section aria-labelledby="import-step-3" className="flex flex-col gap-2">
                <h3 id="import-step-3" className="m-0 text-sm font-semibold">
                  {t('products.bulkImport.step3Title')}
                </h3>
                {headerProblem && (
                  <p role="alert" className="m-0 text-xs font-medium text-danger">
                    {missing.length > 0 && <>{t('products.bulkImport.missingCols', { cols: missing.join(', ') })} </>}
                    {extra.length > 0 && <>{t('products.bulkImport.extraCols', { cols: extra.join(', ') })} </>}
                    {wrongOrder && <>{t('products.bulkImport.wrongOrder')} </>}
                    {t('products.bulkImport.startFromTemplate')}
                  </p>
                )}
                <div className="overflow-x-auto rounded border border-line">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-canvas text-muted">
                      <tr>
                        {preview.header.map((column, c) => (
                          <th
                            key={`${column}-${c}`}
                            className={cn('px-2 py-1.5 font-semibold whitespace-nowrap', !COLUMNS.includes(column) && 'text-danger')}
                            title={COLUMNS.includes(column) ? undefined : t('products.bulkImport.colNotInTemplate')}
                          >
                            {column}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {preview.rows.map((row, i) => (
                        <tr key={i} className="border-t border-line">
                          {preview.header.map((column, c) => (
                            <td key={`${column}-${c}`} className="max-w-[180px] truncate px-2 py-1.5" title={row[c]}>
                              {row[c]}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="m-0 text-xs text-muted">{t('products.bulkImport.previewLimit', { count: PREVIEW_ROWS })}</p>
              </section>
            )}

            {uploading && (
              <div role="status" className="flex flex-col gap-1.5">
                <div className="h-1.5 overflow-hidden rounded-full bg-brand-tint">
                  <span className="block h-full w-1/3 animate-pulse rounded-full bg-action" />
                </div>
                <p className="m-0 text-xs text-muted">{t('products.bulkImport.importingStatus', { name: file?.name })}</p>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          {result ? (
            <>
              <Button type="button" variant="secondary" onClick={reset}>
                {t('products.bulkImport.importAnother')}
              </Button>
              <Button type="button" onClick={() => close(false)}>
                {t('products.bulkImport.done')}
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="secondary" disabled={uploading} onClick={() => close(false)}>
                {t('products.bulkImport.cancel')}
              </Button>
              <Button type="button" disabled={!file || Boolean(fileError) || headerProblem || uploading} onClick={upload}>
                {uploading ? t('products.bulkImport.importingBtn') : t('products.bulkImport.importBtn')}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ImportResult({ result }: { result: BulkImportResult }) {
  const { t } = useTranslation('seller')
  // 1 dòng sai nhiều cột thì có nhiều lỗi: đếm số dòng bị bỏ qua, không đếm số lỗi
  const skippedRows = new Set(result.errors.map((error) => error.row)).size
  const allGood = skippedRows === 0
  return (
    <div className="flex flex-col gap-3">
      <div className={cn('flex items-start gap-2.5 rounded border px-3 py-2.5 text-sm', allGood ? 'border-success/30 bg-success/5 text-success' : 'border-amber/40 bg-amber/10 text-ink')}>
        <Icon name={allGood ? 'check_circle' : 'warning'} className={cn('mt-px shrink-0 text-[18px]', !allGood && 'text-amber-on-white')} />
        <p className="m-0">
          <strong>
            {result.importedCount > 0
              ? t('products.bulkImport.resultSaved', { count: result.importedCount })
              : t('products.bulkImport.resultNone')}
          </strong>{' '}
          {result.importedCount === 1 && `${t('products.bulkImport.resultCheckOne')} `}
          {result.importedCount > 1 && `${t('products.bulkImport.resultCheckMany')} `}
          {!allGood && t('products.bulkImport.resultSkipped', { count: skippedRows })}
        </p>
      </div>
      {result.errors.length > 0 && (
        <div className="max-h-72 overflow-auto rounded border border-line">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 bg-canvas text-xs text-muted uppercase">
              <tr>
                <th className="px-3 py-2 font-semibold">{t('products.bulkImport.colRow')}</th>
                <th className="px-3 py-2 font-semibold">{t('products.bulkImport.colColumn')}</th>
                <th className="px-3 py-2 font-semibold">{t('products.bulkImport.colProblem')}</th>
              </tr>
            </thead>
            <tbody>
              {/* BE gom lỗi theo từng bước kiểm tra, không theo dòng: xếp lại theo dòng cho dễ sửa file */}
              {[...result.errors].sort((a, b) => a.row - b.row).map((error, i) => (
                <tr key={`${error.row}-${error.field}-${i}`} className="border-t border-line align-top">
                  <td className="px-3 py-2 tabular-nums">{error.row}</td>
                  <td className="px-3 py-2 font-medium break-all">{error.field}</td>
                  <td className="px-3 py-2 break-words text-muted">{error.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
