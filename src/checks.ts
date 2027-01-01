// Checks that a message from a browser is exactly the shape the types promise.
// Anything not listed is dropped, so nothing unexpected gets into the rules.

/** Returns a clean copy, or throws. */
export type Check<T> = (value: unknown) => T
export type Fields<T> = { [K in keyof T]-?: {} extends Pick<T, K> ? Check<T[K] | undefined> : Check<T[K]> }

const bad = (): never => { throw new Error('Malformed message') }

export const number = (low: number, high: number): Check<number> => (v) =>
  typeof v === 'number' && v >= low && v <= high ? v : bad()

export const whole = (low: number, high: number): Check<number> => (v) =>
  Number.isInteger(v) ? number(low, high)(v) : bad()

export const text = (longest: number): Check<string> => (v) =>
  typeof v === 'string' && v.trim().length > 0 && v.length <= longest ? v : bad()

export const oneOf = <T extends string | number | boolean>(...options: T[]): Check<T> => (v) =>
  options.includes(v as T) ? (v as T) : bad()

export const listOf = <T>(check: Check<T>, longest: number): Check<T[]> => (v) =>
  Array.isArray(v) && v.length <= longest ? v.map(check) : bad()

/** May be left out, and then is. */
export const maybe = <T>(check: Check<T>): Check<T | undefined> => (v) => (v === undefined ? undefined : check(v))

export const orNull = <T>(check: Check<T>): Check<T | null> => (v) => (v === null ? null : check(v))

export const object = <T extends object>(fields: Fields<T>): Check<T> => (v) => {
  if (typeof v !== 'object' || v === null) return bad()
  const out: Record<string, unknown> = {}
  for (const [key, check] of Object.entries(fields as Record<string, Check<unknown>>)) {
    const value = check(Object.hasOwn(v, key) ? (v as Record<string, unknown>)[key] : undefined)
    if (value !== undefined) out[key] = value
  }
  return out as T
}

/** One of several shapes, told apart by `type`. */
export const tagged = <T extends { type: string }>(
  shapes: { [K in T['type']]: Fields<Omit<Extract<T, { type: K }>, 'type'>> },
): Check<T> => (v) => {
  const type = typeof v === 'object' && v !== null ? (v as { type?: unknown }).type : undefined
  if (typeof type !== 'string' || !Object.hasOwn(shapes, type)) return bad()
  const fields = (shapes as Record<string, Fields<object>>)[type]!
  return { type, ...object(fields)(v) } as unknown as T
}
