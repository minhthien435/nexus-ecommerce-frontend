export class ApiError extends Error {
  constructor({ statusCode = 500, errorCode = 'INTERNAL_SERVER_ERROR', message = 'An error occurred', errors = [], data = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.errorCode = errorCode
    this.errors = errors
    this.data = data
  }

  static from(payload, fallbackStatus) {
    return new ApiError({
      statusCode: payload?.statusCode ?? fallbackStatus,
      errorCode: payload?.errorCode,
      message: payload?.message,
      errors: payload?.errors ?? [],
      data: payload?.data ?? null,
    })
  }

  // Lỗi theo field dạng { email: 'Email không đúng định dạng' } để đổ thẳng vào form
  get fieldErrors() {
    return Object.fromEntries(this.errors.map((e) => [e.field, e.message]))
  }
}
