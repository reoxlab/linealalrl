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

import { qrHouseholderRhsNum } from './direct.ts'

/**
 * Resuelve por QR de Householder el problema de mínimos cuadrados para la
 * matriz real a de m×n y el vector b de m entradas. Requiere m ≥ n y rango
 * completo por columnas. Devuelve los n coeficientes de x, las m entradas
 * del residuo b − Ax y su norma euclídea, sin modificar a ni b.
 */
export function minimosCuadrados(
  a: number[][],
  b: number[],
): { x: number[]; residuo: number[]; normaResiduo: number } {
  const m = a.length
  const n = a[0]?.length ?? 0
  if (m === 0 || n === 0) throw new Error('La matriz A está vacía.')
  for (let i = 0; i < m; i++) {
    if (a[i].length !== n) {
      throw new Error(
        `La fila ${i + 1} de A tiene ${a[i].length} columnas, pero las demás tienen ${n}. Todas las filas de A deben tener la misma longitud.`,
      )
    }
  }
  if (b.length !== m) {
    throw new Error(`Dimensiones incompatibles: A tiene ${m} filas y el vector b tiene ${b.length} entradas.`)
  }
  if (m < n) {
    throw new Error(
      `Sistema subdeterminado: A es de ${m}×${n}; se necesitan al menos tantas ecuaciones como incógnitas.`,
    )
  }
  for (let i = 0; i < m; i++) {
    if (!Number.isFinite(b[i])) {
      throw new Error(`El vector b contiene un valor no finito en la posición ${i + 1}.`)
    }
  }

  // La factorización compartida valida las entradas de A y devuelve R de m×n
  // y qtb = Qᵀb sin materializar Q (m×m), que mínimos cuadrados no necesita.
  const { R, qtb } = qrHouseholderRhsNum(a, b)

  // Criterio de rango por columna: |Rᵢᵢ| se compara con la norma euclídea
  // de su propia columna de R (filas 0..i, pues R es triangular superior),
  // no con la diagonal máxima global. Así el umbral es invariante al
  // escalado individual de columnas: una columna pequeña pero ortogonal a
  // las anteriores no se rechaza como dependiente, y una columna casi
  // colineal con una grande sí se rechaza aunque su |Rᵢᵢ| sea grande en
  // términos absolutos. Math.hypot acumula la norma sin desbordar.
  // Una columna nula tiene norma 0 y |Rᵢᵢ| = 0, así que 0 <= 0 la rechaza
  // sin dividir por cero.
  const toleranciaRelativa = m * Number.EPSILON
  for (let i = 0; i < n; i++) {
    let normaColumna = 0
    for (let k = 0; k <= i; k++) normaColumna = Math.hypot(normaColumna, R[k][i])
    if (Math.abs(R[i][i]) <= toleranciaRelativa * normaColumna) {
      throw new Error(
        `La matriz A tiene rango deficiente: la columna ${i + 1} es numéricamente dependiente de las anteriores (|R[${i + 1}][${i + 1}]| = ${R[i][i]}, norma de la columna = ${normaColumna}).`,
      )
    }
  }

  // Solo se requieren las primeras n componentes de Qᵀb.
  const x = new Array<number>(n)
  for (let i = n - 1; i >= 0; i--) {
    let rhs = qtb[i]
    for (let j = i + 1; j < n; j++) rhs -= R[i][j] * x[j]
    x[i] = rhs / R[i][i]
    if (!Number.isFinite(x[i])) throw new Error('La solución excede el rango de punto flotante.')
  }

  const residuo = new Array<number>(m)
  let normaResiduo = 0
  for (let i = 0; i < m; i++) {
    let ax = 0
    for (let j = 0; j < n; j++) ax += a[i][j] * x[j]
    residuo[i] = b[i] - ax
    // hypot acumula la norma sin elevar al cuadrado directamente valores de escala extrema.
    normaResiduo = Math.hypot(normaResiduo, residuo[i])
  }
  if (!Number.isFinite(normaResiduo)) throw new Error('El residuo excede el rango de punto flotante.')
  return { x, residuo, normaResiduo }
}
