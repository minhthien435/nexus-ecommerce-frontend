import type { FieldError } from '@/types'

export interface ApiErrorInit {
  statusCode?: number
  errorCode?: string
  message?: string
  errors?: FieldError[]
  data?: unknown
}

/** Envelope lỗi do BE (hoặc mock) trả về, có thể thiếu field */
type ErrorPayload = Partial<ApiErrorInit> | null | undefined

export class ApiError extends Error {
  statusCode: number
  errorCode: string
  errors: FieldError[]
  data: unknown

  constructor({
    statusCode = 500,
    errorCode = 'INTERNAL_SERVER_ERROR',
    message = 'An error occurred',
    errors = [],
    data = null,
  }: ApiErrorInit = {}) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.errorCode = errorCode
    this.errors = errors
    this.data = data
  }

  static from(payload: ErrorPayload, fallbackStatus: number) {
    return new ApiError({
      statusCode: payload?.statusCode ?? fallbackStatus,
      errorCode: payload?.errorCode,
      message: payload?.message,
      errors: payload?.errors ?? [],
      data: payload?.data ?? null,
    })
  }

  // Lỗi theo field dạng { email: 'Email không đúng định dạng' } để đổ thẳng vào form
  get fieldErrors(): Record<string, string> {
    return Object.fromEntries(this.errors.map((e) => [e.field, e.message]))
  }
}

/** Kiểm tra một giá trị bắt được trong catch có phải ApiError không */
export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError

/**
 * Đổi giá trị bắt được trong catch (kiểu unknown) thành ApiError để đọc statusCode, fieldErrors...
 *   catch (e) { const error = toApiError(e); setErrors(error.fieldErrors) }
 */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  return new ApiError({ message: error instanceof Error ? error.message : undefined })
}
