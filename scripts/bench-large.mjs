#!/usr/bin/env node
// Copyright (C) 2026 Francisco Peña Gallardo (Reox Lab)
//
// This file is part of LinealAlRL.
//
// Benchmark reproducible para medir los límites máximos de sistemas grandes en float64.
// Uso: node scripts/bench-large.mjs
// Al final, verifica que las constantes de src/limits.ts no prometan más de lo
// medido (un máximo medido por debajo de su constante = discrepancia, salida 1).

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import * as esbuild from 'esbuild'

const SEED = 20261125
const REPS = 3
const MAX_TIME_MS = 2000
const DIRECT_MAX_RES = 1e-6
const ITER_TOL = 1e-8
const ITER_MAX_RES = 1e-8
const ITER_MAX_ITER = 10000
const HARD_CAP_DIM = 2000

// PRNG determinista (Mulberry32)
function createRng(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Genera una matriz SPD bien condicionada A = MᵀM + n·I con entradas de M
 * uniformes en [-1, 1], solución exacta x* = [1, ..., 1]ᵀ y b = A·x*.
 */
function generateSpdSystem(n, seed) {
  const rng = createRng((seed ^ Math.imul(n, 2654435761)) >>> 0)
  // Guardamos columnas de M como filas de Mᵀ para acelerar el producto punto
  const mt = Array.from({ length: n }, () => {
    const col = new Float64Array(n)
    for (let k = 0; k < n; k++) {
      col[k] = rng() * 2 - 1
    }
    return col
  })

  const a = Array.from({ length: n }, () => new Array(n).fill(0))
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

  const xStar = new Array(n).fill(1)
  const b = new Array(n).fill(0)
  for (let i = 0; i < n; i++) {
    let s = 0
    const row = a[i]
    for (let j = 0; j < n; j++) s += row[j] * xStar[j]
    b[i] = s
  }

  return { a, b, xStar }
}

function median(values) {
  const sorted = values.slice().sort((x, y) => x - y)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[mid] : 0.5 * (sorted[mid - 1] + sorted[mid])
}

async function loadModules() {
  const dir = mkdtempSync(join(tmpdir(), 'linealalrl-bench-'))
  const numericOut = join(dir, 'numeric.mjs')
  const iterativeOut = join(dir, 'iterative.mjs')
  const limitsOut = join(dir, 'limits.mjs')

  await esbuild.build({
    entryPoints: [resolve('src/numeric.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile: numericOut,
    logLevel: 'error',
  })
  await esbuild.build({
    entryPoints: [resolve('src/iterative.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile: iterativeOut,
    logLevel: 'error',
  })
  await esbuild.build({
    entryPoints: [resolve('src/limits.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile: limitsOut,
    logLevel: 'error',
  })

  const numeric = await import(pathToFileURL(numericOut).href)
  const iterative = await import(pathToFileURL(iterativeOut).href)
  const limits = await import(pathToFileURL(limitsOut).href)
  return {
    numeric,
    iterative,
    limits,
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  }
}

function getRepsConfig(n) {
  if (n <= 100) {
    return { reps: 5, discardCold: true }
  }
  return { reps: 3, discardCold: false }
}

function measureDirectMethod(fn, a, b, residualRelativo, repsConfig = { reps: REPS, discardCold: false }) {
  const times = []
  const residuals = []
  const totalReps = repsConfig.reps
  for (let r = 0; r < totalReps; r++) {
    const res = fn(a, b)
    times.push(res.tiempoMs)
    residuals.push(residualRelativo(a, res.x, b))
    // Si una sola corrida supera 5× el umbral (10 s), abortamos repeticiones extra para no eternizar
    if (res.tiempoMs > MAX_TIME_MS * 5 && r === 0) {
      break
    }
  }
  const sampleTimes = repsConfig.discardCold && times.length > 1 ? times.slice(1) : times
  const sampleResiduals = repsConfig.discardCold && residuals.length > 1 ? residuals.slice(1) : residuals
  const tiempoMedianoMs = median(sampleTimes)
  const residuoMediano = median(sampleResiduals)
  const valido =
    tiempoMedianoMs < MAX_TIME_MS &&
    Number.isFinite(residuoMediano) &&
    residuoMediano < DIRECT_MAX_RES
  return { tiempoMedianoMs, residuoMediano, valido, corridas: sampleTimes.length }
}

function measureIterMethod(fn, a, b, residualRelativo, repsConfig = { reps: REPS, discardCold: false }) {
  const n = b.length
  const x0 = new Array(n).fill(0)
  const times = []
  const residuals = []
  let convergioAll = true
  let itersLast = 0
  let motivo = ''
  const totalReps = repsConfig.reps

  for (let r = 0; r < totalReps; r++) {
    const t0 = performance.now()
    const res = fn(a, b, x0, ITER_TOL, ITER_MAX_ITER)
    const dt = Math.max(0, performance.now() - t0)
    times.push(dt)
    if ('error' in res) {
      convergioAll = false
      motivo = res.error
      residuals.push(Number.POSITIVE_INFINITY)
      break
    }
    if (!res.convergio) {
      convergioAll = false
      motivo = res.motivo ?? 'No convergió'
    }
    itersLast = res.iteraciones.length
    residuals.push(residualRelativo(a, res.x, b))
    if (dt > MAX_TIME_MS * 5 && r === 0) {
      break
    }
  }

  const sampleTimes = repsConfig.discardCold && times.length > 1 ? times.slice(1) : times
  const sampleResiduals = repsConfig.discardCold && residuals.length > 1 ? residuals.slice(1) : residuals
  const tiempoMedianoMs = median(sampleTimes)
  const residuoMediano = median(sampleResiduals)
  const valido =
    convergioAll &&
    itersLast < ITER_MAX_ITER &&
    tiempoMedianoMs < MAX_TIME_MS &&
    Number.isFinite(residuoMediano) &&
    residuoMediano < ITER_MAX_RES

  return {
    tiempoMedianoMs,
    residuoMediano,
    convergio: convergioAll,
    iteraciones: itersLast,
    valido,
    corridas: sampleTimes.length,
    motivo,
  }
}

function fmtMs(ms) {
  return ms < 10 ? ms.toFixed(3) : ms.toFixed(1)
}

function fmtSci(val) {
  if (!Number.isFinite(val)) return String(val)
  return val.toExponential(2)
}

async function main() {
  const { numeric, iterative, limits, cleanup } = await loadModules()
  try {
    const {
      gaussSolveNum,
      luSolveNum,
      choleskySolveNum,
      qrSolveNum,
      residualRelativo,
    } = numeric
    const { jacobi, conjugateGradient } = iterative

    // Calentamiento robusto JIT con n = 50 para forzar optimizaciones en V8 (TurboFan/Maglev)
    const warm50 = generateSpdSystem(50, SEED ^ 0x9e3779b9)
    const warmX0 = new Array(50).fill(0)
    for (let w = 0; w < 5; w++) {
      gaussSolveNum(warm50.a, warm50.b)
      luSolveNum(warm50.a, warm50.b)
      choleskySolveNum(warm50.a, warm50.b)
      qrSolveNum(warm50.a, warm50.b)
      jacobi(warm50.a, warm50.b, warmX0, ITER_TOL, 50)
      conjugateGradient(warm50.a, warm50.b, warmX0, ITER_TOL, 50, { skipSpdCheck: true })
    }

    const systemCache = new Map()
    function getSystem(n) {
      if (!systemCache.has(n)) {
        systemCache.set(n, generateSpdSystem(n, SEED))
      }
      return systemCache.get(n)
    }

    const directMethods = [
      { key: 'gauss', label: 'Gauss', fn: gaussSolveNum },
      { key: 'lu', label: 'LU', fn: luSolveNum },
      { key: 'cholesky', label: 'Cholesky', fn: choleskySolveNum },
      { key: 'qr', label: 'QR', fn: qrSolveNum },
    ]

    const directBaseDims = [10, 50, 100, 200, 500]
    const directExtraDims = [1000, 2000]
    const directRows = []

    // Evaluamos tamaños base y, si 500 pasa en al menos un método (o todos), probamos tamaños mayores hasta el corte o HARD_CAP_DIM.
    const activeDirect = new Set(directMethods.map((m) => m.key))

    for (const n of [...directBaseDims, ...directExtraDims]) {
      const isExtra = !directBaseDims.includes(n)
      if (isExtra && activeDirect.size === 0) break
      if (n > HARD_CAP_DIM) break

      const { a, b } = getSystem(n)
      const row = { n, results: {} }

      for (const m of directMethods) {
        if (isExtra && !activeDirect.has(m.key)) {
          row.results[m.key] = { skipped: true }
          continue
        }
        const r = measureDirectMethod(m.fn, a, b, residualRelativo, getRepsConfig(n))
        row.results[m.key] = r
        if (n >= 500 && !r.valido) {
          activeDirect.delete(m.key)
        }
      }
      directRows.push(row)
    }

    const iterMethods = [
      { key: 'jacobi', label: 'Jacobi', fn: (a, b, x0, tol, maxIter) => jacobi(a, b, x0, tol, maxIter) },
      {
        key: 'cg',
        label: 'CG',
        fn: (a, b, x0, tol, maxIter) =>
          conjugateGradient(a, b, x0, tol, maxIter, { skipSpdCheck: true }),
      },
    ]

    const iterBaseDims = [50, 100, 200, 500, 1000]
    const iterExtraDims = [2000]
    const iterRows = []
    const activeIter = new Set(iterMethods.map((m) => m.key))

    for (const n of [...iterBaseDims, ...iterExtraDims]) {
      const isExtra = !iterBaseDims.includes(n)
      if (isExtra && activeIter.size === 0) break
      if (n > HARD_CAP_DIM) break

      const { a, b } = getSystem(n)
      const row = { n, results: {} }

      for (const m of iterMethods) {
        if (isExtra && !activeIter.has(m.key)) {
          row.results[m.key] = { skipped: true }
          continue
        }
        const r = measureIterMethod(m.fn, a, b, residualRelativo, getRepsConfig(n))
        row.results[m.key] = r
        if (n >= 1000 && !r.valido) {
          activeIter.delete(m.key)
        }
      }
      iterRows.push(row)
    }

    // Cálculo de máximos válidos
    const maxDirectByMethod = {}
    for (const m of directMethods) {
      let best = 0
      for (const row of directRows) {
        const r = row.results[m.key]
        if (r && !r.skipped && r.valido) best = row.n
      }
      maxDirectByMethod[m.key] = best
    }
    const maxDirectAll = Math.min(...Object.values(maxDirectByMethod))

    const maxIterByMethod = {}
    for (const m of iterMethods) {
      let best = 0
      for (const row of iterRows) {
        const r = row.results[m.key]
        if (r && !r.skipped && r.valido) best = row.n
      }
      maxIterByMethod[m.key] = best
    }
    const maxIterAll = Math.min(...Object.values(maxIterByMethod))

    console.log(
      `=== Benchmark LinealAlRL v0.2 (seed=${SEED}, reps=5 descartando fría en n<=100, reps=3 en n>100) ===`,
    )
    console.log('CG evaluado con skipSpdCheck: true (sin verificación Cholesky previa O(n³/6)).')
    console.log(
      `Criterio directos: mediana < ${MAX_TIME_MS} ms y residuo relativo < ${DIRECT_MAX_RES}`,
    )
    console.log(
      `Criterio iterativos: mediana < ${MAX_TIME_MS} ms, residuo relativo < ${ITER_MAX_RES}, convergencia < ${ITER_MAX_ITER} iter (tol=${ITER_TOL})`,
    )
    console.log('')

    console.log('--- Solucionadores directos (float64) ---')
    console.log('| n | Método | Tiempo mediano (ms) | Residuo relativo | Válido |')
    console.log('|---:|---|---:|---:|:---:|')
    for (const row of directRows) {
      for (const m of directMethods) {
        const r = row.results[m.key]
        if (r.skipped) continue
        console.log(
          `| ${row.n} | ${m.label} | ${fmtMs(r.tiempoMedianoMs)} | ${fmtSci(r.residuoMediano)} | ${r.valido ? 'Sí' : 'No'} |`,
        )
      }
    }
    console.log('')
    console.log('Máximo directo por método:', maxDirectByMethod)
    console.log(`Máximo directo común (todos los métodos directos válidos): ${maxDirectAll}`)
    console.log('')

    console.log('--- Solucionadores iterativos (float64) ---')
    console.log('| n | Método | Tiempo mediano (ms) | Iteraciones | Residuo relativo | Convergió | Válido |')
    console.log('|---:|---|---:|---:|---:|:---:|:---:|')
    for (const row of iterRows) {
      for (const m of iterMethods) {
        const r = row.results[m.key]
        if (r.skipped) continue
        console.log(
          `| ${row.n} | ${m.label} | ${fmtMs(r.tiempoMedianoMs)} | ${r.iteraciones} | ${fmtSci(r.residuoMediano)} | ${r.convergio ? 'Sí' : 'No'} | ${r.valido ? 'Sí' : 'No'} |`,
        )
      }
    }
    console.log('')
    console.log('Máximo iterativo por método:', maxIterByMethod)
    console.log(`Máximo iterativo común (Jacobi y CG válidos): ${maxIterAll}`)
    console.log('')
    // Las constantes de src/limits.ts son topes conservadores fijados a mano: el
    // bench comprueba que ninguna prometa más de lo que la medición entrega
    // (medido < constante = discrepancia, salida 1) y avisa cuando la medición
    // supera la constante (tope conservador, no es error: Jacobi en n = 2000
    // oscila entre corridas y por eso su constante se queda en 1000).
    const discrepancias = limits.verificarLimitesMedidos({
      directoPorMetodo: maxDirectByMethod,
      directoComun: maxDirectAll,
      iterativoPorMetodo: maxIterByMethod,
      iterativoComun: maxIterAll,
    })
    if (discrepancias.length === 0) {
      console.log(
        'Límites verificados: ningún máximo medido queda por debajo de su constante en src/limits.ts.',
      )
    } else {
      console.log('DISCREPANCIA entre los máximos medidos y src/limits.ts:')
      for (const d of discrepancias) console.log(`- ${d}`)
      console.log(
        'Actualiza las constantes de src/limits.ts (y docs/medicion-limites-v0.2.md) con la nueva medición.',
      )
      process.exitCode = 1
    }
    const comparaciones = [
      ['Gauss (directo)', maxDirectByMethod.gauss, limits.MAX_DIRECT_DIM_BY_METHOD.gauss],
      ['LU (directo)', maxDirectByMethod.lu, limits.MAX_DIRECT_DIM_BY_METHOD.lu],
      ['Cholesky (directo)', maxDirectByMethod.cholesky, limits.MAX_DIRECT_DIM_BY_METHOD.cholesky],
      ['QR (directo)', maxDirectByMethod.qr, limits.MAX_DIRECT_DIM_BY_METHOD.qr],
      ['Directo común', maxDirectAll, limits.MAX_DIRECT_NUM_DIM],
      ['Jacobi (iterativo)', maxIterByMethod.jacobi, limits.MAX_ITER_DIM_BY_METHOD.jacobi],
      ['CG (iterativo)', maxIterByMethod.cg, limits.MAX_ITER_DIM_BY_METHOD.cg],
      ['Iterativo común', maxIterAll, limits.MAX_ITER_NUM_DIM],
    ]
    for (const [nombre, medido, constante] of comparaciones) {
      if (medido > constante) {
        console.log(
          `Nota: ${nombre}: medido ${medido}×${medido}, constante ${constante}×${constante} (tope conservador).`,
        )
      }
    }
  } finally {
    cleanup()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
