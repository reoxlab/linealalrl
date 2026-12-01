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

// Límites máximos de dimensión para sistemas exactos y numéricos (float64).
// Los límites numéricos se fijan con base en mediciones empíricas documentadas en
// docs/medicion-limites-v0.2.md y reproducibles con `node scripts/bench-large.mjs`.

/** Dimensión máxima para la rejilla interactiva y pasos exactos en fracciones (Rat). */
export const MAX_EXACT_DIM = 6

/**
 * Dimensión máxima medida por método directo en float64.
 *
 * Medido empíricamente con `node scripts/bench-large.mjs` (criterio: mediana < 2000 ms y residuo < 1e-6):
 * - Gauss: 1000×1000 (687.9 ms)
 * - LU: 1000×1000 (649.2 ms)
 * - Cholesky: 1000×1000 (341.6 ms)
 * - QR: 500×500 (1476.0 ms; en n = 1000 excede el límite con ~15.1 s)
 *
 * Nota: Los máximos por método aquí registrados sirven como referencia empírica y benchmark.
 * La interfaz de usuario (pegado e importación) aplica el límite común conservador
 * MAX_DIRECT_NUM_DIM (500×500) para garantizar que cualquiera de los métodos directos
 * responda en tiempo y forma.
 */
export const MAX_DIRECT_DIM_BY_METHOD: Readonly<{
  gauss: number
  lu: number
  cholesky: number
  qr: number
}> = {
  gauss: 1000,
  lu: 1000,
  cholesky: 1000,
  qr: 500,
}

/**
 * Dimensión máxima medida para solucionadores directos numéricos en float64
 * (`gaussSolveNum`, `luSolveNum`, `choleskySolveNum`, `qrSolveNum`).
 *
 * Cómo se midió:
 * - Script: `node scripts/bench-large.mjs` (semilla fija 20261125, matrices SPD A = MᵀM + n·I).
 * - Tamaños probados: 10, 50, 100, 200, 500, 1000 y 2000 (reps=5 con descarte en n<=100, reps=3 en n>100).
 * - Criterio de aceptación: mediana del tiempo < 2000 ms y residuo relativo < 1e-6
 *   en todos los métodos directos.
 * - Resultado: en n = 500 pasan los 4 métodos (Cholesky 55.3 ms, Gauss 72.4 ms, LU 80.9 ms,
 *   QR 1476.0 ms; residuo ~1e-15). En n = 1000, QR tarda 15065.8 ms (> 2000 ms) aunque
 *   Gauss/LU/Cholesky pasan holgadamente (341-688 ms); en n = 2000 todos los directos exceden 2000 ms.
 * - Fecha y entorno: 2026-11-25, Node.js v22.23.5 en Magi (Linux x86_64, i7-7700 @ 3.60 GHz).
 */
export const MAX_DIRECT_NUM_DIM = 500

/**
 * Dimensión máxima medida por método iterativo en float64.
 *
 * Medido empíricamente con `node scripts/bench-large.mjs` (criterio: mediana < 2000 ms, residuo < 1e-8, maxIter = 10000):
 * - Jacobi: 1000×1000 (439.8–457.5 ms; en n = 2000 oscila entre 1962.1 ms y 2026.5 ms, inestable frente al corte de 2000 ms).
 * - Gradiente Conjugado (CG con `skipSpdCheck: true`): 2000×2000 (278.4–288.0 ms en 20 iteraciones en matrices SPD).
 *
 * Nota: El máximo de CG (2000×2000) es de referencia empírica / benchmark y uso programático.
 * La interfaz de usuario (pegado e importación) aplica el límite común MAX_ITER_NUM_DIM (1000×1000)
 * para toda la familia iterativa.
 */
export const MAX_ITER_DIM_BY_METHOD: Readonly<{
  jacobi: number
  cg: number
}> = {
  jacobi: 1000,
  cg: 2000,
}

/**
 * Dimensión máxima común medida para solucionadores iterativos numéricos en float64
 * (`jacobi`, `gaussSeidel`, `sor`, `conjugateGradient`).
 *
 * Cómo se midió:
 * - Script: `node scripts/bench-large.mjs` (semilla fija 20261125, matrices SPD A = MᵀM + n·I,
 *   tol = 1e-8, maxIter = 10000; CG evaluado con `skipSpdCheck: true`).
 * - Tamaños probados: 50, 100, 200, 500, 1000 y 2000 (reps=5 con descarte en n<=100, reps=3 en n>100).
 * - Criterio de aceptación: mediana del tiempo < 2000 ms, residuo relativo < 1e-8 y
 *   convergencia antes de maxIter en Jacobi y Gradiente Conjugado.
 * - Resultado: en n = 1000 pasan ambos métodos con amplio margen (Jacobi 439.8–457.5 ms, CG 65.0–69.1 ms).
 *   En n = 2000, Gradiente Conjugado pasa holgadamente (278.4–288.0 ms con `skipSpdCheck`), pero
 *   Jacobi bordea el corte de 2000 ms (1962.1 ms en corrida 1, 2026.5 ms en corrida 2) resultando inestable.
 *   Por tanto, el máximo común para la familia iterativa queda en 1000.
 * - Fecha y entorno: 2026-11-25, Node.js v22.23.5 en Magi (Linux x86_64, i7-7700 @ 3.60 GHz).
 */
export const MAX_ITER_NUM_DIM = 1000

/**
 * Describe los límites máximos actuales en español llano para mostrar en la interfaz.
 */
export function describeLimits(): string {
  return `Sistemas exactos con pasos: hasta ${MAX_EXACT_DIM}×${MAX_EXACT_DIM}. Sistemas directos: hasta ${MAX_DIRECT_NUM_DIM}×${MAX_DIRECT_NUM_DIM} (Gauss, LU y Cholesky llegan hasta ${MAX_DIRECT_DIM_BY_METHOD.gauss}×${MAX_DIRECT_DIM_BY_METHOD.gauss}, mientras que QR se limita a ${MAX_DIRECT_DIM_BY_METHOD.qr}×${MAX_DIRECT_DIM_BY_METHOD.qr}). Sistemas iterativos: hasta ${MAX_ITER_NUM_DIM}×${MAX_ITER_NUM_DIM} (Gradiente Conjugado llega hasta ${MAX_ITER_DIM_BY_METHOD.cg}×${MAX_ITER_DIM_BY_METHOD.cg} en matrices SPD). Más grandes pueden tardar mucho o perder precisión.`
}
