export class ValidationError extends Error {
  readonly errors: Record<string, string>
  constructor(errors: Record<string, string> | string) {
    const map = typeof errors === 'string' ? { _: errors } : errors
    super(Object.values(map)[0] ?? 'ورودی نامعتبر است.')
    this.name = 'ValidationError'
    this.errors = map
  }
}
export const isIsoDate = (s: unknown): s is string => {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number) as [number, number, number]
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}
export const isTime = (s: unknown): boolean => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
export const isNonNegInt = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
export const isPosInt = (n: unknown): n is number => isNonNegInt(n) && n > 0

/** جمع‌کننده خطاهای فیلد؛ در پایان اگر خطایی بود ValidationError می‌اندازد */
export class Check {
  private e: Record<string, string> = {}
  that(ok: boolean, field: string, message: string): this {
    if (!ok && !(field in this.e)) this.e[field] = message
    return this
  }
  done(): void {
    if (Object.keys(this.e).length) throw new ValidationError(this.e)
  }
}
