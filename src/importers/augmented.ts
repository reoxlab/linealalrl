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

// Conversión y partición de matrices aumentadas [A | b] para solucionadores y matrices.
//
// Formato Ax = b:
// Cada fila del archivo trae los coeficientes de A y la ÚLTIMA columna es b.
// Para el módulo de matrices sin sistema, el archivo es la matriz tal cual.
// Para los solucionadores, la última columna siempre es b.
//
// Ejemplo (sistema 2×2, x = [2, 3]):
// 2 1 7
// 1 -1 -1
// (2x + y = 7; x − y = −1.)

import { parseRat } from '../rational.ts'

export type AoaToNumerosResult =
  | { ok: true; datos: number[][] }
  | { ok: false; error: string }

export type DividirAumentadaResult =
  | { ok: true; a: number[][]; b?: number[] }
  | { ok: false; error: string }

function isEmptyCell(val: unknown): boolean {
  if (val === null || val === undefined) return true
  if (typeof val === 'string' && val.trim() === '') return true
  return false
}

function isRowEmpty(row: unknown[]): boolean {
  if (!row || row.length === 0) return true
  return row.every(isEmptyCell)
}

/**
 * Convierte una matriz de celdas (AoA) en matriz numérica de float64 (`number[][]`).
 * Acepta números, cadenas numéricas ("3", "-2.5", "1e3"), comas decimales ("0,5")
 * y fracciones ("1/2", "-3/4", con espacios opcionales alrededor de /).
 *
 * - Ignora filas TOTALMENTE vacías.
 * - Ignora columnas finales (a la derecha) TOTALMENTE vacías en todas las filas.
 * - Rechaza con mensaje en español indicando coordenadas (1-based) ante:
 *   - Matriz vacía.
 *   - Filas con distinto número de columnas.
 *   - Celdas vacías interiores.
 *   - Celdas no numéricas (muestra el texto tal cual).
 *   - Dimensiones mayores que `maxDim`.
 */
export function aoaToNumeros(
  aoa: unknown[][],
  maxDim: number,
): AoaToNumerosResult {
  if (!aoa || aoa.length === 0) {
    return { ok: false, error: 'La matriz está vacía.' }
  }

  // Identificar filas no vacías conservando el índice original (1-based)
  interface FilaConOrigen {
    origRow: number
    cells: unknown[]
  }

  const filasActivas: FilaConOrigen[] = []
  for (let r = 0; r < aoa.length; r++) {
    const fila = aoa[r]
    if (!Array.isArray(fila) || isRowEmpty(fila)) {
      continue
    }
    filasActivas.push({ origRow: r + 1, cells: fila })
  }

  if (filasActivas.length === 0) {
    return { ok: false, error: 'La matriz está vacía.' }
  }

  // Detectar la última columna con datos no vacíos en cualquier fila activa
  let maxColConDatos = -1
  for (const f of filasActivas) {
    for (let c = f.cells.length - 1; c >= 0; c--) {
      if (!isEmptyCell(f.cells[c])) {
        if (c > maxColConDatos) {
          maxColConDatos = c
        }
        break
      }
    }
  }

  if (maxColConDatos === -1) {
    return { ok: false, error: 'La matriz está vacía.' }
  }

  const colsEsperadas = maxColConDatos + 1
  const filasTotal = filasActivas.length

  // Validar dimensiones frente a maxDim
  if (filasTotal > maxDim || colsEsperadas > maxDim) {
    return {
      ok: false,
      error: `La matriz es de ${filasTotal}×${colsEsperadas}, pero el máximo permitido es ${maxDim}×${maxDim}.`,
    }
  }

  const resultado: number[][] = []

  for (let idx = 0; idx < filasActivas.length; idx++) {
    const { origRow, cells } = filasActivas[idx]

    // Si la fila tiene menos columnas que las esperadas (falta celda al final)
    if (cells.length < colsEsperadas) {
      return {
        ok: false,
        error: `La fila ${origRow} tiene distinto largo: tiene ${cells.length} columnas, pero se esperaban ${colsEsperadas}.`,
      }
    }

    const filaNumeros: number[] = new Array(colsEsperadas)

    for (let c = 0; c < colsEsperadas; c++) {
      const colNum = c + 1
      const val = cells[c]

      if (isEmptyCell(val)) {
        return {
          ok: false,
          error: `Celda vacía en la fila ${origRow}, columna ${colNum}.`,
        }
      }

      if (typeof val === 'number') {
        if (!Number.isFinite(val)) {
          return {
            ok: false,
            error: `Celda no numérica en la fila ${origRow}, columna ${colNum}: «${String(val)}».`,
          }
        }
        filaNumeros[c] = val
        continue
      }

      if (typeof val === 'string') {
        const rat = parseRat(val)
        if (rat === null) {
          return {
            ok: false,
            error: `Celda no numérica en la fila ${origRow}, columna ${colNum}: «${val}».`,
          }
        }
        const num = rat.toNumber()
        if (!Number.isFinite(num)) {
          return {
            ok: false,
            error: `Celda no numérica en la fila ${origRow}, columna ${colNum}: «${val}».`,
          }
        }
        filaNumeros[c] = num
        continue
      }

      return {
        ok: false,
        error: `Celda no numérica en la fila ${origRow}, columna ${colNum}: «${String(val)}».`,
      }
    }

    resultado.push(filaNumeros)
  }

  return { ok: true, datos: resultado }
}

/**
 * Divide la matriz numérica rectangular datos según el modo indicado. Devuelve
 * la matriz de coeficientes A y, en modo sistema, el vector b, o un error en español.
 *
 * - En `modo === 'sistema'`: la última columna es `b`. Exige al menos 2 columnas
 *   y que `A` sea cuadrada (filas = columnas - 1) salvo si se activa permitirRectangular.
 *   Si se exige una matriz cuadrada y la dimensión no coincide, devuelve este error:
 *   «Para resolver Ax = b la matriz A debe ser cuadrada: el archivo trae F filas y C columnas, así que A sería de F×(C−1)».
 * - En `modo === 'matriz'`: devuelve la matriz completa tal cual (sin vector `b`).
 */
export function dividirAumentada(
  datos: number[][],
  modo: 'sistema' | 'matriz',
  permitirRectangular = false,
): DividirAumentadaResult {
  const f = datos.length
  if (f === 0) {
    return { ok: false, error: 'La matriz está vacía.' }
  }
  const c = datos[0]?.length ?? 0
  if (c === 0) {
    return { ok: false, error: 'La matriz está vacía.' }
  }

  if (modo === 'matriz') {
    return {
      ok: true,
      a: datos.map((row) => [...row]),
    }
  }

  if (c < 2 && permitirRectangular) {
    return { ok: false, error: 'La matriz aumentada necesita al menos dos columnas (A y b).' }
  }

  if (c < 2 || (!permitirRectangular && f !== c - 1)) {
    const aCols = Math.max(0, c - 1)
    return {
      ok: false,
      error: `Para resolver Ax = b la matriz A debe ser cuadrada: el archivo trae ${f} filas y ${c} columnas, así que A sería de ${f}×${aCols}.`,
    }
  }

  const a: number[][] = []
  const b: number[] = []

  for (let i = 0; i < f; i++) {
    const row = datos[i]
    a.push(row.slice(0, c - 1))
    b.push(row[c - 1])
  }

  return { ok: true, a, b }
}
