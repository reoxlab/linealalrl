// Copyright (C) 2026 Francisco Peña Gallardo (Reox Lab)
//
// This file is part of LinealAlRL.
//
// LinealAlRL is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// LinealAlRL is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with LinealAlRL. If not, see <https://www.gnu.org/licenses/>.

// Solucionadores directos numéricos en punto flotante (float64) para sistemas grandes Ax = b.
// Sin pasos intermedios, fracciones ni LaTeX: devuelven solo la solución x y el tiempo en ms.

import { qrHouseholderNum, verifySpdCholesky } from './direct.ts'
import { residualNorm2 } from './iterative.ts'

export interface NumericSolveResult {
  x: number[]
  tiempoMs: number
}

export { generateSpdSystem, generarSistemaGrande50, SEED_BENCHMARK } from './ejemplos.ts'

const PIVOT_REL_TOL = 1e-12

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now()
  }
  return Date.now()
}

function assertSystemNum(
  a: number[][],
  b: number[],
  contexto: string,
): { n: number; maxAbsA: number; maxAbsB: number } {
  const filas = a.length
  const cols = filas > 0 ? a[0].length : 0
  if (filas === 0 || cols === 0 || filas !== cols || a.some((row) => row.length !== filas)) {
    throw new Error(
      `${contexto} requiere una matriz cuadrada no vacía (recibida ${filas}×${cols}).`,
    )
  }

  const n = filas
  if (b.length !== n) {
    throw new Error(
      `Dimensiones incompatibles en ${contexto}: A es ${n}×${n} pero el vector b tiene ${b.length} entradas.`,
    )
  }

  let maxAbsA = 0
  for (let i = 0; i < n; i++) {
    const row = a[i]
    for (let j = 0; j < n; j++) {
      const v = row[j]
      if (!Number.isFinite(v)) {
        throw new Error(
          `La matriz A contiene un valor no finito en (${i + 1}, ${j + 1}).`,
        )
      }
      const av = Math.abs(v)
      if (av > maxAbsA) maxAbsA = av
    }
  }

  let maxAbsB = 0
  for (let i = 0; i < n; i++) {
    const v = b[i]
    if (!Number.isFinite(v)) {
      throw new Error(
        `El vector b contiene un valor no finito en la entrada ${i + 1}.`,
      )
    }
    const av = Math.abs(v)
    if (av > maxAbsB) maxAbsB = av
  }

  return { n, maxAbsA, maxAbsB }
}

function backSubstituteUpper(u: number[][], rhs: number[], contexto: string): number[] {
  const n = u.length
  const x = new Array<number>(n)
  for (let i = n - 1; i >= 0; i--) {
    const row = u[i]
    let suma = rhs[i]
    for (let j = i + 1; j < n; j++) {
      suma -= row[j] * x[j]
    }
    const val = suma / row[i]
    if (!Number.isFinite(val)) {
      throw new Error(
        `${contexto} desbordó el rango de punto flotante o encontró un pivote nulo en la fila ${i + 1}.`,
      )
    }
    x[i] = val === 0 ? 0 : val
  }
  return x
}

function unscaleSolution(
  z: number[],
  maxAbsA: number,
  maxAbsB: number,
  contexto: string,
): number[] {
  const n = z.length
  if (maxAbsB === 0) {
    return new Array<number>(n).fill(0)
  }
  const ratio = maxAbsB / maxAbsA
  const x = new Array<number>(n)
  for (let i = 0; i < n; i++) {
    const val = Number.isFinite(ratio) ? z[i] * ratio : (z[i] / maxAbsA) * maxAbsB
    if (!Number.isFinite(val)) {
      throw new Error(`${contexto} desbordó el rango de punto flotante al deshacer el escalado.`)
    }
    x[i] = val === 0 ? 0 : val
  }
  return x
}

function safeNorm2(v: readonly number[]): number {
  let maxAbs = 0
  for (let i = 0; i < v.length; i++) {
    const av = Math.abs(v[i])
    if (!Number.isFinite(av)) return av
    if (av > maxAbs) maxAbs = av
  }
  if (maxAbs === 0) return 0
  let sumSq = 0
  for (let i = 0; i < v.length; i++) {
    const s = v[i] / maxAbs
    sumSq += s * s
  }
  return maxAbs * Math.sqrt(sumSq)
}

/**
 * Eliminación gaussiana con pivoteo parcial en float64.
 * No muta los arreglos de entrada.
 */
export function gaussSolveNum(a: number[][], b: number[]): NumericSolveResult {
  const t0 = nowMs()
  const contexto = 'La eliminación gaussiana numérica'
  const { n, maxAbsA, maxAbsB } = assertSystemNum(a, b, contexto)

  if (maxAbsA === 0) {
    throw new Error(
      'La matriz A es singular (matriz nula): el sistema no tiene solución única.',
    )
  }

  const m: number[][] = Array.from({ length: n }, (_, i) => {
    const src = a[i]
    const row = new Array<number>(n)
    for (let j = 0; j < n; j++) row[j] = src[j] / maxAbsA
    return row
  })

  const bScale = maxAbsB === 0 ? 1 : maxAbsB
  const rhs = new Array<number>(n)
  for (let i = 0; i < n; i++) rhs[i] = b[i] / bScale

  for (let k = 0; k < n; k++) {
    let pivotRow = k
    let bestAbs = Math.abs(m[k][k])
    for (let r = k + 1; r < n; r++) {
      const cand = Math.abs(m[r][k])
      if (cand > bestAbs) {
        bestAbs = cand
        pivotRow = r
      }
    }

    if (!Number.isFinite(bestAbs) || bestAbs < PIVOT_REL_TOL) {
      throw new Error(
        `La matriz A es singular (o numéricamente singular: pivote relativo ${bestAbs.toExponential(2)} en la columna ${k + 1}): el sistema no tiene solución única.`,
      )
    }

    if (pivotRow !== k) {
      const tmpRow = m[k]
      m[k] = m[pivotRow]
      m[pivotRow] = tmpRow
      const tmpRhs = rhs[k]
      rhs[k] = rhs[pivotRow]
      rhs[pivotRow] = tmpRhs
    }

    const rowK = m[k]
    const pivote = rowK[k]
    const rhsK = rhs[k]
    for (let i = k + 1; i < n; i++) {
      const rowI = m[i]
      const elem = rowI[k]
      if (elem === 0) continue
      const factor = elem / pivote
      rowI[k] = 0
      for (let j = k + 1; j < n; j++) {
        rowI[j] -= factor * rowK[j]
      }
      rhs[i] -= factor * rhsK
    }
  }

  const z = backSubstituteUpper(m, rhs, contexto)
  const x = unscaleSolution(z, maxAbsA, maxAbsB, contexto)
  return { x, tiempoMs: Math.max(0, nowMs() - t0) }
}

/**
 * Factorización LU de Doolittle con pivoteo parcial en float64 y resolución de Ax = b.
 * No muta los arreglos de entrada.
 */
export function luSolveNum(a: number[][], b: number[]): NumericSolveResult {
  const t0 = nowMs()
  const contexto = 'La solución numérica por LU'
  const { n, maxAbsA, maxAbsB } = assertSystemNum(a, b, contexto)

  if (maxAbsA === 0) {
    throw new Error(
      'La matriz A es singular (matriz nula): el sistema no tiene solución única.',
    )
  }

  const lu: number[][] = Array.from({ length: n }, (_, i) => {
    const src = a[i]
    const row = new Array<number>(n)
    for (let j = 0; j < n; j++) row[j] = src[j] / maxAbsA
    return row
  })

  const perm = Array.from({ length: n }, (_, i) => i)

  for (let k = 0; k < n; k++) {
    let pivotRow = k
    let bestAbs = Math.abs(lu[k][k])
    for (let r = k + 1; r < n; r++) {
      const cand = Math.abs(lu[r][k])
      if (cand > bestAbs) {
        bestAbs = cand
        pivotRow = r
      }
    }

    if (!Number.isFinite(bestAbs) || bestAbs < PIVOT_REL_TOL) {
      throw new Error(
        `La matriz A es singular (o numéricamente singular: pivote relativo ${bestAbs.toExponential(2)} en la columna ${k + 1}): el sistema no tiene solución única.`,
      )
    }

    if (pivotRow !== k) {
      const tmpRow = lu[k]
      lu[k] = lu[pivotRow]
      lu[pivotRow] = tmpRow
      const tmpPerm = perm[k]
      perm[k] = perm[pivotRow]
      perm[pivotRow] = tmpPerm
    }

    const rowK = lu[k]
    const pivote = rowK[k]
    for (let i = k + 1; i < n; i++) {
      const rowI = lu[i]
      const elem = rowI[k]
      if (elem === 0) {
        rowI[k] = 0
        continue
      }
      const factor = elem / pivote
      rowI[k] = factor
      for (let j = k + 1; j < n; j++) {
        rowI[j] -= factor * rowK[j]
      }
    }
  }

  // Sustitución hacia adelante: L y = P (b / bScale)
  const bScale = maxAbsB === 0 ? 1 : maxAbsB
  const y = new Array<number>(n)
  for (let i = 0; i < n; i++) {
    const rowI = lu[i]
    let suma = b[perm[i]] / bScale
    for (let j = 0; j < i; j++) {
      suma -= rowI[j] * y[j]
    }
    y[i] = suma
  }

  // Sustitución hacia atrás: U z = y
  const z = backSubstituteUpper(lu, y, contexto)
  const x = unscaleSolution(z, maxAbsA, maxAbsB, contexto)
  return { x, tiempoMs: Math.max(0, nowMs() - t0) }
}

/**
 * Resolución numérica de Ax = b por Cholesky (A = L·Lᵀ) en float64.
 * Reutiliza `verifySpdCholesky` de `src/direct.ts` para verificar simetría y definitud positiva.
 * Lanza Error en español si A no es SPD o si las entradas son inválidas.
 */
export function choleskySolveNum(a: number[][], b: number[]): NumericSolveResult {
  const t0 = nowMs()
  const contexto = 'La solución numérica por Cholesky'
  const { n, maxAbsA } = assertSystemNum(a, b, contexto)

  if (maxAbsA === 0) {
    throw new Error(
      'La matriz A es nula y no es definida positiva. Cholesky solo aplica a matrices simétricas definidas positivas (SPD).',
    )
  }

  // Verificación adicional de simetría con tolerancia puramente relativa para matrices muy pequeñas (maxAbsA < 1)
  if (maxAbsA < 1) {
    const relSymTol = maxAbsA * 1e-12
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (Math.abs(a[i][j] - a[j][i]) > relSymTol) {
          throw new Error(
            `La matriz A no es simétrica (a_${i + 1},${j + 1} = ${a[i][j]} ≠ a_${j + 1},${i + 1} = ${a[j][i]}). Cholesky solo aplica a matrices simétricas definidas positivas (SPD).`,
          )
        }
      }
    }
  }

  const spd = verifySpdCholesky(a, 'Cholesky')
  if (!spd.ok) {
    throw new Error(spd.error)
  }

  const { L } = spd

  // L y = b
  const y = new Array<number>(n)
  for (let i = 0; i < n; i++) {
    const row = L[i]
    let suma = b[i]
    for (let j = 0; j < i; j++) {
      suma -= row[j] * y[j]
    }
    const val = suma / row[i]
    if (!Number.isFinite(val)) {
      throw new Error(
        `${contexto} desbordó el rango de punto flotante en la fila ${i + 1}.`,
      )
    }
    y[i] = val === 0 ? 0 : val
  }

  // Lᵀ x = y
  const x = new Array<number>(n)
  for (let i = n - 1; i >= 0; i--) {
    let suma = y[i]
    for (let j = i + 1; j < n; j++) {
      suma -= L[j][i] * x[j]
    }
    const val = suma / L[i][i]
    if (!Number.isFinite(val)) {
      throw new Error(
        `${contexto} desbordó el rango de punto flotante en la fila ${i + 1}.`,
      )
    }
    x[i] = val === 0 ? 0 : val
  }

  return { x, tiempoMs: Math.max(0, nowMs() - t0) }
}

/**
 * Resolución numérica de Ax = b por factorización QR (Householder) en float64.
 * Reutiliza `qrHouseholderNum` de `src/direct.ts`. No muta los arreglos de entrada.
 */
export function qrSolveNum(a: number[][], b: number[]): NumericSolveResult {
  const t0 = nowMs()
  const contexto = 'La solución numérica por QR'
  const { n, maxAbsA } = assertSystemNum(a, b, contexto)

  if (maxAbsA === 0) {
    throw new Error(
      'La matriz A es singular (matriz nula): el sistema no tiene solución única.',
    )
  }

  const { Q, R } = qrHouseholderNum(a)

  let maxDiag = 0
  for (let i = 0; i < n; i++) {
    const d = Math.abs(R[i][i])
    if (!Number.isFinite(d)) {
      throw new Error(
        'La factorización QR numérica produjo valores fuera de rango (desbordamiento numérico).',
      )
    }
    if (d > maxDiag) maxDiag = d
  }

  const singularTol = maxDiag * PIVOT_REL_TOL
  if (maxDiag === 0) {
    throw new Error(
      'La matriz A es singular (diagonal nula en R): el sistema no tiene solución única.',
    )
  }
  for (let i = 0; i < n; i++) {
    if (Math.abs(R[i][i]) < singularTol) {
      throw new Error(
        `La matriz A es singular (o numéricamente singular: |r_${i + 1},${i + 1}| ≈ ${Math.abs(R[i][i]).toExponential(2)}): el sistema no tiene solución única.`,
      )
    }
  }

  const qtb = new Array<number>(n)
  for (let i = 0; i < n; i++) {
    let suma = 0
    for (let j = 0; j < n; j++) {
      suma += Q[j][i] * b[j]
    }
    if (!Number.isFinite(suma)) {
      throw new Error(
        `${contexto} desbordó el rango de punto flotante al calcular Qᵀb.`,
      )
    }
    qtb[i] = suma
  }

  const x = backSubstituteUpper(R, qtb, contexto)
  return { x, tiempoMs: Math.max(0, nowMs() - t0) }
}

/**
 * Residuo relativo ‖Ax − b‖₂ / max(‖b‖₂, 1e-300).
 * Reutiliza `residualNorm2` de `src/iterative.ts`.
 */
export function residualRelativo(a: number[][], x: number[], b: number[]): number {
  const m = a.length
  if (m === 0) {
    throw new Error('El cálculo del residuo relativo requiere una matriz no vacía.')
  }
  if (b.length !== m) {
    throw new Error(
      `Dimensiones incompatibles en el residuo relativo: A tiene ${m} filas pero b tiene ${b.length} entradas.`,
    )
  }
  const cols = a[0].length
  if (x.length !== cols || a.some((row) => row.length !== cols)) {
    throw new Error(
      `Dimensiones incompatibles en el residuo relativo: A es ${m}×${cols} pero x tiene ${x.length} entradas.`,
    )
  }
  const num = residualNorm2(a, x, b)
  const normB = safeNorm2(b)
  return num / Math.max(normB, 1e-300)
}
