import { useRef, useState, type DragEvent } from 'react'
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

// Lỗi cả file của BE (400) đổi sang câu dễ hiểu; INVALID_CSV có thể là câu kỹ thuật của thư viện đọc CSV
const FILE_ERRORS: Record<string, string> = {
  INVALID_CSV: 'This file does not match the template. Keep the 14 template columns in the same order and give every row 14 cells.',
  EMPTY_CSV: 'The file has no product rows. Add at least one row under the column names.',
  ACTIVE_SHOP_REQUIRED: 'Open your shop first. Only sellers with an active shop can import products.',
  INVALID_FILE_TYPE: 'Choose a .csv file. In Excel, use File › Save As › CSV UTF-8.',
}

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

  // Chỉ tải danh mục khi mở khung: lấy mã danh mục lá cho file mẫu và file tra mã
  const categories = useAsync(() => (open ? catalogApi.getCategories() : Promise.resolve(null)), [open])
  const leaves = categories.data ? leafCategories(categories.data) : []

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
    if (!file || headerProblem || submitting.current) return
    submitting.current = true
    setUploading(true)
    try {
      const imported = await productImportApi.importProducts(file)
      setResult(imported)
      if (imported.importedCount > 0) showToast({ type: 'success', title: `${products(imported.importedCount)} saved as drafts`, message: file.name })
    } catch (e) {
      const error = toApiError(e)
      showToast({ type: 'error', title: 'Could not import the file', message: FILE_ERRORS[error.errorCode] ?? error.message })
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
          <DialogDescription>Add many products at once. Each row is one product with one variant. Imported products are saved as drafts, so you can check them before they go on sale.</DialogDescription>
        </DialogHeader>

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
                  Keep all 14 columns in order. Only description, brand and original_price may be empty. For category_id, copy an ID from the
                  category list. Separate image links with ";". Prices in VND, at least {formatVND(MIN_SKU_PRICE)}; weight in grams, size in cm.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => downloadText(buildImportTemplate(leaves[0]?.id), 'nexus-products-template.csv')}>
                  <Icon name="download" className="text-[18px]" />
                  Download template
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={!categories.data}
                  onClick={() => categories.data && downloadText(buildCategoryList(categories.data), 'nexus-category-ids.csv')}
                >
                  <Icon name="download" className="text-[18px]" />
                  Category IDs
                </Button>
              </div>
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
                {headerProblem && (
                  <p role="alert" className="m-0 text-xs font-medium text-danger">
                    {missing.length > 0 && <>Missing columns: {missing.join(', ')}. </>}
                    {extra.length > 0 && <>Columns not in the template: {extra.join(', ')}. </>}
                    {wrongOrder && <>The columns are not in the same order as the template. </>}
                    Start from the template so the columns match exactly.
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
                            title={COLUMNS.includes(column) ? undefined : 'This column is not in the template'}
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
              <Button type="button" disabled={!file || Boolean(fileError) || headerProblem || uploading} onClick={upload}>
                {uploading ? 'Importing…' : 'Import products'}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const products = (n: number) => `${n} ${n === 1 ? 'product' : 'products'}`

function ImportResult({ result }: { result: BulkImportResult }) {
  // 1 dòng sai nhiều cột thì có nhiều lỗi: đếm số dòng bị bỏ qua, không đếm số lỗi
  const skippedRows = new Set(result.errors.map((error) => error.row)).size
  const allGood = skippedRows === 0
  return (
    <div className="flex flex-col gap-3">
      <div className={cn('flex items-start gap-2.5 rounded border px-3 py-2.5 text-sm', allGood ? 'border-success/30 bg-success/5 text-success' : 'border-amber/40 bg-amber/10 text-ink')}>
        <Icon name={allGood ? 'check_circle' : 'warning'} className={cn('mt-px shrink-0 text-[18px]', !allGood && 'text-amber-on-white')} />
        <p className="m-0">
          <strong>{result.importedCount > 0 ? `${products(result.importedCount)} saved as drafts.` : 'No products were imported.'}</strong>{' '}
          {result.importedCount === 1 && 'Check it in your product list, then publish it to start selling. '}
          {result.importedCount > 1 && 'Check them in your product list, then publish them to start selling. '}
          {!allGood && `${skippedRows === 1 ? '1 row was' : `${skippedRows} rows were`} skipped. Fix them in your file and import only those rows again.`}
        </p>
      </div>
      {result.errors.length > 0 && (
        <div className="max-h-72 overflow-auto rounded border border-line">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 bg-canvas text-xs text-muted uppercase">
              <tr>
                <th className="px-3 py-2 font-semibold">Row</th>
                <th className="px-3 py-2 font-semibold">Column</th>
                <th className="px-3 py-2 font-semibold">Problem</th>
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
