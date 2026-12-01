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
 * Máximos de dimensión medidos por el bench (`node scripts/bench-large.mjs`):
 * el mayor tamaño probado que pasó el criterio de aceptación en cada método
 * y el máximo común de cada familia (el mínimo de sus métodos).
 */
export interface MaximosMedidos {
  /** Mayor dimensión válida medida por método directo. */
  directoPorMetodo: { gauss: number; lu: number; cholesky: number; qr: number }
  /** Mayor dimensión válida medida común a todos los métodos directos. */
  directoComun: number
  /** Mayor dimensión válida medida por método iterativo. */
  iterativoPorMetodo: { jacobi: number; cg: number }
  /** Mayor dimensión válida medida común a todos los métodos iterativos. */
  iterativoComun: number
}

/**
 * Compara los máximos medidos por el bench con las constantes de este módulo.
 *
 * Una discrepancia es un máximo medido POR DEBAJO de su constante: la constante
 * promete más de lo que la medición entrega en esta máquina y hay que revisarla.
 * Un máximo medido por encima de su constante NO es discrepancia: las constantes
 * son topes conservadores fijados a mano (caso conocido: Jacobi en n = 2000 oscila
 * entre corridas alrededor del corte de 2000 ms, por eso su constante se queda
 * en 1000 aunque alguna corrida lo dé válido en 2000). También señala si un máximo
 * común medido no es el mínimo de los máximos por método medidos (error del propio
 * cálculo del bench). El bench usa esta función para fallar en voz alta cuando una
 * medición nueva deja obsoleta una constante, en vez de imprimir en silencio un
 * máximo distinto del que aplica la interfaz.
 *
 * Antes de comparar, valida que cada máximo medido sea un entero finito no
 * negativo: un valor no válido (NaN, infinito o negativo) es en sí una
 * discrepancia, y en ese caso se devuelve solo la lista de valores no válidos,
 * sin seguir con comparaciones que con NaN darían mensajes confusos.
 *
 * @param medidos Máximos calculados por el bench a partir de sus mediciones.
 * @returns Lista de discrepancias en español; vacía cuando no hay ninguna.
 */
export function verificarLimitesMedidos(medidos: MaximosMedidos): string[] {
  const discrepancias: string[] = []
  const medidosPorNombre: Array<[string, number]> = [
    ['Gauss', medidos.directoPorMetodo.gauss],
    ['LU', medidos.directoPorMetodo.lu],
    ['Cholesky', medidos.directoPorMetodo.cholesky],
    ['QR', medidos.directoPorMetodo.qr],
    ['directo común', medidos.directoComun],
    ['Jacobi', medidos.iterativoPorMetodo.jacobi],
    ['Gradiente Conjugado', medidos.iterativoPorMetodo.cg],
    ['iterativo común', medidos.iterativoComun],
  ]
  for (const [nombre, valor] of medidosPorNombre) {
    if (!Number.isFinite(valor) || !Number.isInteger(valor) || valor < 0) {
      discrepancias.push(
        `El máximo medido de ${nombre} no es válido (${valor}): debe ser un entero finito no negativo.`,
      )
    }
  }
  if (discrepancias.length > 0) return discrepancias
  const directos: Array<[string, number, number]> = [
    ['Gauss', medidos.directoPorMetodo.gauss, MAX_DIRECT_DIM_BY_METHOD.gauss],
    ['LU', medidos.directoPorMetodo.lu, MAX_DIRECT_DIM_BY_METHOD.lu],
    ['Cholesky', medidos.directoPorMetodo.cholesky, MAX_DIRECT_DIM_BY_METHOD.cholesky],
    ['QR', medidos.directoPorMetodo.qr, MAX_DIRECT_DIM_BY_METHOD.qr],
  ]
  for (const [metodo, medido, constante] of directos) {
    if (medido < constante) {
      discrepancias.push(
        `El máximo directo medido de ${metodo} es ${medido}×${medido}, pero MAX_DIRECT_DIM_BY_METHOD lo fija en ${constante}×${constante}.`,
      )
    }
  }
  if (medidos.directoComun < MAX_DIRECT_NUM_DIM) {
    discrepancias.push(
      `El máximo directo común medido es ${medidos.directoComun}×${medidos.directoComun}, pero MAX_DIRECT_NUM_DIM lo fija en ${MAX_DIRECT_NUM_DIM}×${MAX_DIRECT_NUM_DIM}.`,
    )
  }
  const iterativos: Array<[string, number, number]> = [
    ['Jacobi', medidos.iterativoPorMetodo.jacobi, MAX_ITER_DIM_BY_METHOD.jacobi],
    ['Gradiente Conjugado', medidos.iterativoPorMetodo.cg, MAX_ITER_DIM_BY_METHOD.cg],
  ]
  for (const [metodo, medido, constante] of iterativos) {
    if (medido < constante) {
      discrepancias.push(
        `El máximo iterativo medido de ${metodo} es ${medido}×${medido}, pero MAX_ITER_DIM_BY_METHOD lo fija en ${constante}×${constante}.`,
      )
    }
  }
  if (medidos.iterativoComun < MAX_ITER_NUM_DIM) {
    discrepancias.push(
      `El máximo iterativo común medido es ${medidos.iterativoComun}×${medidos.iterativoComun}, pero MAX_ITER_NUM_DIM lo fija en ${MAX_ITER_NUM_DIM}×${MAX_ITER_NUM_DIM}.`,
    )
  }
  const minimoDirectoMedido = Math.min(...Object.values(medidos.directoPorMetodo))
  if (medidos.directoComun !== minimoDirectoMedido) {
    discrepancias.push(
      `El máximo directo común medido (${medidos.directoComun}) no es el mínimo de los máximos por método medidos (${minimoDirectoMedido}).`,
    )
  }
  const minimoIterativoMedido = Math.min(...Object.values(medidos.iterativoPorMetodo))
  if (medidos.iterativoComun !== minimoIterativoMedido) {
    discrepancias.push(
      `El máximo iterativo común medido (${medidos.iterativoComun}) no es el mínimo de los máximos por método medidos (${minimoIterativoMedido}).`,
    )
  }
  return discrepancias
}

/**
 * Describe los límites máximos actuales en español llano para mostrar en la interfaz.
 */
export function describeLimits(): string {
  return `Sistemas exactos con pasos: hasta ${MAX_EXACT_DIM}×${MAX_EXACT_DIM}. Sistemas directos: hasta ${MAX_DIRECT_NUM_DIM}×${MAX_DIRECT_NUM_DIM} (Gauss, LU y Cholesky llegan hasta ${MAX_DIRECT_DIM_BY_METHOD.gauss}×${MAX_DIRECT_DIM_BY_METHOD.gauss}, mientras que QR se limita a ${MAX_DIRECT_DIM_BY_METHOD.qr}×${MAX_DIRECT_DIM_BY_METHOD.qr}). Sistemas iterativos: hasta ${MAX_ITER_NUM_DIM}×${MAX_ITER_NUM_DIM} (Gradiente Conjugado llega hasta ${MAX_ITER_DIM_BY_METHOD.cg}×${MAX_ITER_DIM_BY_METHOD.cg} en matrices SPD; ese máximo de CG se midió sin la verificación previa de definitud positiva, que en sistemas grandes la app tampoco repite: la matriz debe ser SPD de antemano y, si no lo es, CG solo lo detecta si la curvatura se vuelve no positiva durante la iteración). Más grandes pueden tardar mucho o perder precisión.`
}
