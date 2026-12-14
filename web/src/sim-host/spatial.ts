/**
 * Three-dimensional arithmetic for the arm terms: vectors, rotations, and one small linear solve.
 *
 * MuJoCo keeps a rotation as nine row-major numbers and a position as a triple inside a longer
 * array, and the engine types those arrays as bare indexables. So everything here reads through
 * `at`, which takes a missing entry as zero, and takes an offset into the array it reads from.
 */

export type Vec3 = [number, number, number]
export type Vec4 = [number, number, number, number]
/** Anything number-indexed: the engine's arrays, typed arrays, plain arrays. */
export type Numbers = { [index: number]: number }

/** `values[index]`, or 0 past the end. */
export const at = (values: Numbers, index: number): number => values[index] ?? 0

/** The three numbers from `start`. */
export const vec3 = (values: Numbers, start: number): Vec3 => [
  at(values, start),
  at(values, start + 1),
  at(values, start + 2),
]

/**
 * The three numbers at `start + 3k`: the first column of the rotation stored row-major at `start`,
 * which is where whatever the rotation describes points its x-axis.
 */
export const column0 = (m: Numbers, start: number): Vec3 => [at(m, start), at(m, start + 3), at(m, start + 6)]

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scale = (a: Vec3, by: number): Vec3 => [a[0] * by, a[1] * by, a[2] * by]
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const norm = (a: Vec3): number => Math.sqrt(dot(a, a))
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

/** The rotation stored row-major at `offset`, applied to `v`. */
export function rotate(m: Numbers, offset: number, v: Vec3): Vec3 {
  return [
    at(m, offset) * v[0] + at(m, offset + 1) * v[1] + at(m, offset + 2) * v[2],
    at(m, offset + 3) * v[0] + at(m, offset + 4) * v[1] + at(m, offset + 5) * v[2],
    at(m, offset + 6) * v[0] + at(m, offset + 7) * v[1] + at(m, offset + 8) * v[2],
  ]
}

/** The same rotation, the other way round: its transpose applied to `v`. */
export function unrotate(m: Numbers, offset: number, v: Vec3): Vec3 {
  return [
    at(m, offset) * v[0] + at(m, offset + 3) * v[1] + at(m, offset + 6) * v[2],
    at(m, offset + 1) * v[0] + at(m, offset + 4) * v[1] + at(m, offset + 7) * v[2],
    at(m, offset + 2) * v[0] + at(m, offset + 5) * v[1] + at(m, offset + 8) * v[2],
  ]
}

/** The second rotation expressed in the first's frame (R₁ᵀ · R₂), as nine row-major numbers. */
export function relativeRotation(m: Numbers, first: number, second: number): number[] {
  const out = new Array<number>(9).fill(0)
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      for (let k = 0; k < 3; k++) {
        out[3 * row + col] = (out[3 * row + col] ?? 0) + at(m, first + 3 * k + row) * at(m, second + 3 * k + col)
      }
    }
  }
  return out
}

/** The quaternion (w, x, y, z) of the rotation stored row-major from `offset`. */
export function quaternion(m: Numbers, offset: number): Vec4 {
  const [r00, r01, r02] = vec3(m, offset)
  const [r10, r11, r12] = vec3(m, offset + 3)
  const [r20, r21, r22] = vec3(m, offset + 6)
  const trace = r00 + r11 + r22
  if (trace > 0) {
    const s = 2 * Math.sqrt(trace + 1)
    return [0.25 * s, (r21 - r12) / s, (r02 - r20) / s, (r10 - r01) / s]
  }
  if (r00 > r11 && r00 > r22) {
    const s = 2 * Math.sqrt(1 + r00 - r11 - r22)
    return [(r21 - r12) / s, 0.25 * s, (r01 + r10) / s, (r02 + r20) / s]
  }
  if (r11 > r22) {
    const s = 2 * Math.sqrt(1 + r11 - r00 - r22)
    return [(r02 - r20) / s, (r01 + r10) / s, 0.25 * s, (r12 + r21) / s]
  }
  const s = 2 * Math.sqrt(1 + r22 - r00 - r11)
  return [(r10 - r01) / s, (r02 + r20) / s, (r12 + r21) / s, 0.25 * s]
}

/** The `[x, y, z]` a config writes, or a thrown error naming where it was to be found. */
export function triple(value: unknown, where: string): Vec3 {
  const list = Array.isArray(value) ? value.map(Number) : []
  if (list.length !== 3 || list.some((entry) => !Number.isFinite(entry))) {
    throw new Error(`${where} 应写成 [x, y, z]`)
  }
  return list as Vec3
}

/**
 * Where the x-axis points in the rotation that fixed-axis XYZ Euler angles `[roll, pitch, yaw]`
 * (in radians, R = Rz(yaw) · Ry(pitch) · Rx(roll)) describe.
 */
export function xAxisOf([, pitch, yaw]: Vec3): Vec3 {
  return [Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch)]
}

/** The fixed-axis XYZ Euler angles, in radians, of the rotation stored row-major at `offset`. */
export function eulerXyz(m: Numbers, offset: number): Vec3 {
  const sinPitch = Math.min(1, Math.max(-1, -at(m, offset + 6)))
  const pitch = Math.asin(sinPitch)
  if (Math.abs(sinPitch) < 1 - 1e-9) {
    return [Math.atan2(at(m, offset + 7), at(m, offset + 8)), pitch, Math.atan2(at(m, offset + 3), at(m, offset))]
  }
  // Pointing straight up or down, roll and yaw are one angle too many: the roll is called zero.
  return [0, pitch, Math.atan2(-at(m, offset + 1), at(m, offset + 4))]
}

export function multiply(a: number[][], b: number[][]): number[][] {
  const width = b[0]?.length ?? 0
  return a.map((row) =>
    Array.from({ length: width }, (_, col) => row.reduce((sum, value, k) => sum + value * at(b[k] ?? [], col), 0)),
  )
}

export function transpose(a: number[][]): number[][] {
  return (a[0] ?? []).map((_, col) => a.map((row) => row[col] ?? 0))
}

/** Solves A X = B for every column of B (Gauss-Jordan, pivoted); `null` if A is singular. */
export function solve(a: number[][], b: number[][]): number[][] | null {
  const n = a.length
  const width = b[0]?.length ?? 0
  const rows = a.map((row, r) => [...row, ...(b[r] ?? [])])
  for (let col = 0; col < n; col++) {
    let pivot = col
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(at(rows[r] ?? [], col)) > Math.abs(at(rows[pivot] ?? [], col))) pivot = r
    }
    const swapped = rows[pivot] ?? []
    rows[pivot] = rows[col] ?? []
    rows[col] = swapped
    const diagonal = at(rows[col] ?? [], col)
    if (Math.abs(diagonal) < 1e-12) return null
    for (let r = 0; r < n; r++) {
      if (r === col) continue
      const factor = at(rows[r] ?? [], col) / diagonal
      if (factor === 0) continue
      for (let k = col; k < n + width; k++) {
        rows[r]![k] = at(rows[r] ?? [], k) - factor * at(rows[col] ?? [], k)
      }
    }
  }
  return rows.map((row, r) => row.slice(n).map((value) => value / at(row, r)))
}
