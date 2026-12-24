import { numbers } from "../format.ts"

export interface Point {
  readonly x: number
  readonly y: number
}

/** Rounds a maximum up to 1, 2, 2.5 or 5 times a power of ten so gridlines land on even numbers. */
export function niceMax(value: number, steps = 4): number {
  if (value <= 0) {
    return steps
  }
  const raw = value / steps
  const power = 10 ** Math.floor(Math.log10(raw))
  const unit = [1, 2, 2.5, 5, 10].find((factor) => factor * power >= raw) ?? 10
  return unit * power * steps
}

export function ticks(max: number, steps = 4): ReadonlyArray<number> {
  return Array.from({ length: steps + 1 }, (_, index) => (max / steps) * index)
}

/** Monotone cubic (Fritsch–Carlson): smooth, and never overshoots past a data point. */
export function smoothPath(points: ReadonlyArray<Point>): string {
  const count = points.length
  const first = points[0]
  if (!first) {
    return ""
  }
  if (count < 3) {
    return points.map((point, index) => `${index ? "L" : "M"}${point.x},${point.y}`).join("")
  }
  const slopes: Array<number> = []
  for (let index = 0; index < count - 1; index++) {
    const a = points[index]
    const b = points[index + 1]
    slopes.push(a && b ? (b.y - a.y) / (b.x - a.x || 1) : 0)
  }
  const tangents = points.map((_, index) => {
    if (index === 0) {
      return slopes[0] ?? 0
    }
    if (index === count - 1) {
      return slopes[count - 2] ?? 0
    }
    const before = slopes[index - 1] ?? 0
    const after = slopes[index] ?? 0
    // The harmonic mean bounds each tangent by twice the smaller slope, so no segment leaves its endpoints' range.
    return before * after <= 0 ? 0 : 2 * before * after / (before + after)
  })
  let path = `M${first.x},${first.y}`
  for (let index = 0; index < count - 1; index++) {
    const a = points[index]
    const b = points[index + 1]
    if (!a || !b) {
      continue
    }
    const third = (b.x - a.x) / 3
    path += `C${a.x + third},${a.y + (tangents[index] ?? 0) * third} ${b.x - third},${
      b.y - (tangents[index + 1] ?? 0) * third
    } ${b.x},${b.y}`
  }
  return path
}

/** Every nth label, so an axis never shows more than `max`. */
export function sparseLabels(count: number, max: number): ReadonlySet<number> {
  const every = Math.max(1, Math.ceil(count / max))
  const picks = new Set<number>()
  for (let index = 0; index < count; index += every) {
    picks.add(index)
  }
  const last = count - 1
  if (!picks.has(last)) {
    picks.delete(last - (last % every))
    picks.add(last)
  }
  return picks
}

/** The fraction digits `value` needs to print exactly, up to six. */
const decimalsOf = (value: number): number => {
  for (let digits = 0; digits < 6; digits++) {
    const scaled = value * 10 ** digits
    if (Math.abs(Math.round(scaled) - scaled) <= 1e-9 * Math.max(1, Math.abs(scaled))) return digits
  }
  return 6
}

/** A step of 1, 2 or 5 times a power of ten, close to `raw`. */
const niceStep = (raw: number): number => {
  const power = 10 ** Math.floor(Math.log10(raw))
  const error = raw / power
  return power * (error >= Math.sqrt(50) ? 10 : error >= Math.sqrt(10) ? 5 : error >= Math.SQRT2 ? 2 : 1)
}

/** A value axis's ticks and how to write them. */
export interface AxisTicks {
  readonly values: ReadonlyArray<number>
  readonly format: (value: number) => string
}

/**
 * About `count` ticks on round numbers between `low` and `high`, and a format that writes each one exactly, so no two
 * read the same: "4,760" and "4,780" rather than "4.8K" twice. Compact ("1.2M") only while that stays exact and short.
 * `integers` keeps the step whole, for counts.
 */
export function axisTicks(low: number, high: number, count: number, integers = false): AxisTicks {
  const raw = niceStep(Math.max(high - low, Number.MIN_VALUE) / count)
  const step = integers ? Math.max(1, raw) : raw
  const digits = decimalsOf(step)
  const first = Math.ceil(low / step - 1e-9)
  const last = Math.max(first, Math.floor(high / step + 1e-9))
  const values = high > low ?
    Array.from({ length: last - first + 1 }, (_, index) => Number(((first + index) * step).toFixed(digits))) :
    [low]
  const biggest = Math.max(...values.map(Math.abs))
  const unit = 1000 ** Math.min(4, Math.max(0, Math.floor(Math.log10(biggest) / 3)))
  const compactDigits = decimalsOf(step / unit)
  const compact = biggest >= 10_000 && compactDigits <= (biggest >= 1_000_000 ? 2 : 1)
  const formatter = new Intl.NumberFormat(
    "en",
    compact ?
      { notation: "compact", maximumFractionDigits: compactDigits } :
      { maximumFractionDigits: decimalsOf(step) }
  )
  return { values, format: (value) => formatter.format(value) }
}

export function compactNumber(value: number): string {
  return numbers.compact(value)
}
