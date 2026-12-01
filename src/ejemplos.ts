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

// Generadores deterministas de sistemas de prueba grandes para LinealAlRL.

function createRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Semilla fija del benchmark documentado en docs/medicion-limites-v0.2.md. */
export const SEED_BENCHMARK = 20261125

/**
 * Genera una matriz SPD bien condicionada A = MᵀM + n·I con entradas de M
 * uniformes en [-1, 1], solución exacta x* = [1, ..., 1]ᵀ y b = A·x*.
 * Es la misma construcción utilizada en el benchmark reproducible de límites.
 *
 * No es diagonalmente dominante: es SPD bien condicionada; Jacobi/Gauss-Seidel/SOR
 * convergen por ser SPD con ρ < 1 en este caso, y CG es el método natural.
 */
export function generateSpdSystem(
  n: number,
  seed: number = SEED_BENCHMARK,
): { a: number[][]; b: number[]; xStar: number[] } {
  const rng = createRng((seed ^ Math.imul(n, 2654435761)) >>> 0)
  const mt = Array.from({ length: n }, () => {
    const col = new Float64Array(n)
    for (let k = 0; k < n; k++) {
      col[k] = rng() * 2 - 1
    }
    return col
  })

  const a = Array.from({ length: n }, () => new Array<number>(n).fill(0))
  for (let i = 0; i < n; i++) {
    const ci = mt[i]
    for (let j = i; j < n; j++) {
      const cj = mt[j]
      let s = 0
      for (let k = 0; k < n; k++) {
        s += ci[k] * cj[k]
      }
      if (i === j) s += n
      a[i][j] = s
      a[j][i] = s
    }
  }

  const xStar = new Array<number>(n).fill(1)
  const b = new Array<number>(n).fill(0)
  for (let i = 0; i < n; i++) {
    let s = 0
    const row = a[i]
    for (let j = 0; j < n; j++) {
      s += row[j] * xStar[j]
    }
    b[i] = s
  }

  return { a, b, xStar }
}

/**
 * Ejemplo predefinido de sistema grande 50×50 con solución conocida x* = [1, ..., 1]ᵀ.
 *
 * No es diagonalmente dominante: es SPD bien condicionada; Jacobi/Gauss-Seidel/SOR
 * convergen por ser SPD con ρ < 1 en este caso, y CG es el método natural.
 */
export function generarSistemaGrande50(): {
  a: number[][]
  b: number[]
  xStar: number[]
} {
  return generateSpdSystem(50, SEED_BENCHMARK)
}
