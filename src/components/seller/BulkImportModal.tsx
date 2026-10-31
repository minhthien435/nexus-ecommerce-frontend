import { useRef, useState, type DragEvent } from 'react'
import { isSampleData, productImportApi, toApiError } from '@/api'
import Icon from '@/components/common/Icon'
import SampleDataNote from '@/components/common/SampleDataNote'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { BULK_IMPORT_COLUMNS, BULK_IMPORT_MAX_BYTES, BULK_IMPORT_REQUIRED } from '@/constants/shop'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { BulkImportResult } from '@/types'
import { buildImportTemplate, downloadText, parseCsv } from '@/utils/csv'

interface BulkImportModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Đóng khung sau khi đã nhập được ít nhất 1 sản phẩm: trang tải lại danh sách để hiện sản phẩm mới */
  onImported: () => void
}

const PREVIEW_ROWS = 5
const formatSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`)

// Seller nhập nhiều sản phẩm bằng file CSV (kế hoạch Seller Shop, giai đoạn 6):
// tải file mẫu → chọn / kéo thả file → xem trước 5 dòng → nhập → báo dòng thành công và dòng lỗi.
export default function BulkImportModal({ open, onOpenChange, onImported }: BulkImportModalProps) {
  const { showToast } = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<{ header: string[]; rows: string[][] } | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState<BulkImportResult | null>(null)
  // Khoá bấm "Import" 2 lần trước khi nút kịp khoá
  const submitting = useRef(false)

  const missing = preview ? BULK_IMPORT_REQUIRED.filter((column) => !preview.header.includes(column)) : []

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
    if (!/\.csv$/i.test(picked.name)) return void (setFile(null), setPreview(null), setFileError('Choose a .csv file. In Excel, use File › Save As › CSV UTF-8.'))
    if (picked.size > BULK_IMPORT_MAX_BYTES) return void (setFile(null), setPreview(null), setFileError(`The file is ${formatSize(picked.size)}. The limit is 5 MB.`))
    // Chỉ đọc vài dòng đầu để xem trước, cả file do BE đọc
    const parsed = parseCsv(await picked.slice(0, 64 * 1024).text(), PREVIEW_ROWS)
    setFile(picked)
    setPreview(parsed)
    setFileError(parsed.header.length ? null : 'This file is empty.')
  }

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault()
    setDragging(false)
    void pick(event.dataTransfer.files[0])
  }

  const upload = async () => {
    if (!file || missing.length || submitting.current) return
    submitting.current = true
    setUploading(true)
    try {
      const imported = await productImportApi.importProducts(file)
      setResult(imported)
      if (imported.importedCount > 0) showToast({ type: 'success', title: `${imported.importedCount} products imported`, message: file.name })
    } catch (e) {
      const error = toApiError(e)
      showToast({ type: 'error', title: 'Could not import the file', message: error.message })
    } finally {
      submitting.current = false
      setUploading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Import products from CSV</DialogTitle>
          <DialogDescription>Add many products at once. Each row is one product with one variant; products go live right away.</DialogDescription>
        </DialogHeader>

        {isSampleData('productImport') && <SampleDataNote subject="product import" />}

        {result ? (
          <ImportResult result={result} />
        ) : (
          <div className="flex flex-col gap-4">
            <section aria-labelledby="import-step-1" className="flex flex-col gap-2 rounded border border-line p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h3 id="import-step-1" className="m-0 text-sm font-semibold">
                  1. Fill in the template
                </h3>
                <p className="m-0 text-xs text-muted">
                  Required: {BULK_IMPORT_REQUIRED.join(', ')}. Separate several image links with ";". Prices in VND, weight in grams.
                </p>
              </div>
              <Button type="button" variant="secondary" size="sm" className="shrink-0" onClick={() => downloadText(buildImportTemplate(), 'nexus-products-template.csv')}>
                <Icon name="download" className="text-[18px]" />
                Download template
              </Button>
            </section>

            <section aria-labelledby="import-step-2" className="flex flex-col gap-2">
              <h3 id="import-step-2" className="m-0 text-sm font-semibold">
                2. Upload your file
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
                  <span className="text-sm font-semibold">Drop a .csv file here or click to choose</span>
                )}
                <span className="text-xs text-muted">{file ? 'Click to choose another file' : 'Up to 5 MB, UTF-8'}</span>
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
                  {fileError}
                </p>
              )}
            </section>

            {preview && preview.header.length > 0 && (
              <section aria-labelledby="import-step-3" className="flex flex-col gap-2">
                <h3 id="import-step-3" className="m-0 text-sm font-semibold">
                  3. Check the first rows
                </h3>
                {missing.length > 0 && (
                  <p role="alert" className="m-0 text-xs font-medium text-danger">
                    Missing columns: {missing.join(', ')}. Start from the template so the column names match.
                  </p>
                )}
                <div className="overflow-x-auto rounded border border-line">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-canvas text-muted">
                      <tr>
                        {preview.header.map((column) => (
                          <th
                            key={column}
                            className={cn('px-2 py-1.5 font-semibold whitespace-nowrap', !(BULK_IMPORT_COLUMNS as readonly string[]).includes(column) && 'text-amber-on-white')}
                            title={(BULK_IMPORT_COLUMNS as readonly string[]).includes(column) ? undefined : 'This column is not in the template and will be ignored'}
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
                            <td key={column} className="max-w-[180px] truncate px-2 py-1.5" title={row[c]}>
                              {row[c]}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="m-0 text-xs text-muted">Showing up to {PREVIEW_ROWS} rows. Every row is checked when you import.</p>
              </section>
            )}

            {uploading && (
              <div role="status" className="flex flex-col gap-1.5">
                <div className="h-1.5 overflow-hidden rounded-full bg-brand-tint">
                  <span className="block h-full w-1/3 animate-pulse rounded-full bg-action" />
                </div>
                <p className="m-0 text-xs text-muted">Importing {file?.name}. This can take a minute for large files.</p>
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          {result ? (
            <>
              <Button type="button" variant="secondary" onClick={reset}>
                Import another file
              </Button>
              <Button type="button" onClick={() => close(false)}>
                Done
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="secondary" disabled={uploading} onClick={() => close(false)}>
                Cancel
              </Button>
              <Button type="button" disabled={!file || Boolean(fileError) || missing.length > 0 || uploading} onClick={upload}>
                {uploading ? 'Importing…' : 'Import products'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ImportResult({ result }: { result: BulkImportResult }) {
  const allGood = result.failedCount === 0
  return (
    <div className="flex flex-col gap-3">
      <div className={cn('flex items-start gap-2.5 rounded border px-3 py-2.5 text-sm', allGood ? 'border-success/30 bg-success/5 text-success' : 'border-amber/40 bg-amber/10 text-ink')}>
        <Icon name={allGood ? 'check_circle' : 'warning'} className={cn('mt-px shrink-0 text-[18px]', !allGood && 'text-amber-on-white')} />
        <p className="m-0">
          <strong>
            {result.importedCount} of {result.totalRows} rows imported.
          </strong>{' '}
          {allGood
            ? 'All products are live in your shop.'
            : `${result.failedCount === 1 ? '1 row was' : `${result.failedCount} rows were`} skipped. Fix them in your file and import those rows again.`}
        </p>
      </div>
      {result.errors.length > 0 && (
        <div className="max-h-72 overflow-auto rounded border border-line">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 bg-canvas text-xs text-muted uppercase">
              <tr>
                <th className="px-3 py-2 font-semibold">Row</th>
                <th className="px-3 py-2 font-semibold">SKU</th>
                <th className="px-3 py-2 font-semibold">Why it was skipped</th>
              </tr>
            </thead>
            <tbody>
              {result.errors.map((error) => (
                <tr key={`${error.row}-${error.skuCode}`} className="border-t border-line align-top">
                  <td className="px-3 py-2 tabular-nums">{error.row}</td>
                  <td className="px-3 py-2 font-medium break-all">{error.skuCode || '—'}</td>
                  <td className="px-3 py-2 text-muted">{error.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
