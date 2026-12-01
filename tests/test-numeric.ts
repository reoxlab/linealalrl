// Pruebas de los solucionadores directos numéricos en float64 (src/numeric.ts).
import { qrSolve } from '../src/direct.ts'
import {
  choleskySolveNum,
  gaussSolveNum,
  luSolveNum,
  qrSolveNum,
  residualRelativo,
} from '../src/numeric.ts'
import { Rat } from '../src/rational.ts'

let passed = 0
let failed = 0
function check(name: string, cond: boolean, extra = ''): void {
  if (cond) {
    passed++
    console.log(`ok ${passed + failed} - ${name}`)
  } else {
    failed++
    console.log(`FAIL ${passed + failed} - ${name} ${extra}`)
  }
}

function throwsErrorMatching(fn: () => unknown, pred: (msg: string) => boolean): boolean {
  try {
    fn()
    return false
  } catch (err) {
    return err instanceof Error && pred(err.message)
  }
}

function maxAbsErr(a: number[], b: number[]): number {
  let best = 0
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i])
    if (d > best) best = d
  }
  return best
}

function createRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function generateSpdSystem(n: number, seed: number): { a: number[][]; b: number[]; xStar: number[] } {
  const rng = createRng(seed)
  const m = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => rng() * 2 - 1),
  )
  const a = Array.from({ length: n }, () => new Array<number>(n).fill(0))
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      let s = 0
      for (let k = 0; k < n; k++) s += m[k][i] * m[k][j]
      if (i === j) s += n
      a[i][j] = s
      a[j][i] = s
    }
  }
  const xStar = Array.from({ length: n }, (_, i) => ((i % 5) - 2) * 0.5 + 1)
  const b = Array.from({ length: n }, (_, i) => {
    let s = 0
    for (let j = 0; j < n; j++) s += a[i][j] * xStar[j]
    return s
  })
  return { a, b, xStar }
}

function generateGeneralSystem(n: number, seed: number): { a: number[][]; b: number[]; xStar: number[] } {
  const rng = createRng(seed)
  const a = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (rng() * 2 - 1) + (i === j ? n : 0)),
  )
  const xStar = Array.from({ length: n }, () => 1)
  const b = Array.from({ length: n }, (_, i) => {
    let s = 0
    for (let j = 0; j < n; j++) s += a[i][j] * xStar[j]
    return s
  })
  return { a, b, xStar }
}

function cloneMatrix(a: number[][]): number[][] {
  return a.map((row) => row.slice())
}

function matEqual(a: number[][], b: number[][]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i].length !== b[i].length) return false
    for (let j = 0; j < a[i].length; j++) {
      if (a[i][j] !== b[i][j]) return false
    }
  }
  return true
}

function freezeSystem(a: number[][], b: number[]): void {
  for (const row of a) Object.freeze(row)
  Object.freeze(a)
  Object.freeze(b)
}

// 1. Sistema 3×3 general con solución conocida x* = [2, -1, 3]
const a3 = [
  [2, 1, -1],
  [-3, -1, 2],
  [-2, 1, 2],
]
const x3Star = [2, 3, -1]
const b3 = [8, -11, -3]

for (const [nombre, fn] of [
  ['gaussSolveNum', gaussSolveNum],
  ['luSolveNum', luSolveNum],
  ['qrSolveNum', qrSolveNum],
] as const) {
  const res = fn(a3, b3)
  const err = maxAbsErr(res.x, x3Star)
  const rRel = residualRelativo(a3, res.x, b3)
  check(`${nombre} 3×3 da solución conocida`, err < 1e-12, `err=${err}`)
  check(`${nombre} 3×3 residuo relativo < 1e-12`, rRel < 1e-12, `res=${rRel}`)
  check(
    `${nombre} 3×3 devuelve tiempoMs >= 0 finito`,
    typeof res.tiempoMs === 'number' && Number.isFinite(res.tiempoMs) && res.tiempoMs >= 0,
    `tiempoMs=${res.tiempoMs}`,
  )
}

// 2. QR numérico coincide con qrSolve exacto en 3×3 (a 1e-9)
const a3Rat = a3.map((row) => row.map((v) => new Rat(v, 1)))
const b3Rat = b3.map((v) => new Rat(v, 1))
const qrExact = qrSolve(a3Rat, b3Rat)
const qrNum3 = qrSolveNum(a3, b3)
check(
  'qrSolveNum coincide con qrSolve en 3×3 (a 1e-9)',
  maxAbsErr(qrNum3.x, qrExact.x) < 1e-9,
  `diff=${maxAbsErr(qrNum3.x, qrExact.x)}`,
)

// 3. Sistema 3×3 SPD con Cholesky y todos los directos
const aSpd3 = [
  [4, 12, -16],
  [12, 37, -43],
  [-16, -43, 98],
]
const xSpd3Star = [1, -2, 0.5]
const bSpd3 = aSpd3.map((row) => row[0] * xSpd3Star[0] + row[1] * xSpd3Star[1] + row[2] * xSpd3Star[2])
const chol3 = choleskySolveNum(aSpd3, bSpd3)
check(
  'choleskySolveNum 3×3 SPD da solución conocida',
  maxAbsErr(chol3.x, xSpd3Star) < 1e-12,
  `err=${maxAbsErr(chol3.x, xSpd3Star)}`,
)
check(
  'choleskySolveNum 3×3 SPD residuo relativo < 1e-12',
  residualRelativo(aSpd3, chol3.x, bSpd3) < 1e-12,
)
check(
  'choleskySolveNum 3×3 SPD devuelve tiempoMs >= 0 finito',
  typeof chol3.tiempoMs === 'number' && Number.isFinite(chol3.tiempoMs) && chol3.tiempoMs >= 0,
)

// 4. Sistemas 50×50 aleatorios con semilla (general para Gauss/LU/QR y SPD para todos incluyendo Cholesky)
const gen50 = generateGeneralSystem(50, 123456)
for (const [nombre, fn] of [
  ['gaussSolveNum', gaussSolveNum],
  ['luSolveNum', luSolveNum],
  ['qrSolveNum', qrSolveNum],
] as const) {
  const res = fn(gen50.a, gen50.b)
  const err = maxAbsErr(res.x, gen50.xStar)
  const rRel = residualRelativo(gen50.a, res.x, gen50.b)
  check(`${nombre} 50×50 general error < 1e-8`, err < 1e-8, `err=${err}`)
  check(`${nombre} 50×50 general residuo relativo < 1e-10`, rRel < 1e-10, `res=${rRel}`)
  check(`${nombre} 50×50 general tiempoMs >= 0`, typeof res.tiempoMs === 'number' && res.tiempoMs >= 0)
}

const spd50 = generateSpdSystem(50, 654321)
for (const [nombre, fn] of [
  ['gaussSolveNum', gaussSolveNum],
  ['luSolveNum', luSolveNum],
  ['choleskySolveNum', choleskySolveNum],
  ['qrSolveNum', qrSolveNum],
] as const) {
  const res = fn(spd50.a, spd50.b)
  const err = maxAbsErr(res.x, spd50.xStar)
  const rRel = residualRelativo(spd50.a, res.x, spd50.b)
  check(`${nombre} 50×50 SPD error < 1e-8`, err < 1e-8, `err=${err}`)
  check(`${nombre} 50×50 SPD residuo relativo < 1e-10`, rRel < 1e-10, `res=${rRel}`)
  check(`${nombre} 50×50 SPD tiempoMs >= 0`, typeof res.tiempoMs === 'number' && res.tiempoMs >= 0)
}

// 5. No mutación de entrada (con arreglos congelados y comparación directa)
const aFrozen = cloneMatrix(aSpd3)
const bFrozen = bSpd3.slice()
const aSnap = cloneMatrix(aSpd3)
const bSnap = bSpd3.slice()
freezeSystem(aFrozen, bFrozen)
for (const [nombre, fn] of [
  ['gaussSolveNum', gaussSolveNum],
  ['luSolveNum', luSolveNum],
  ['choleskySolveNum', choleskySolveNum],
  ['qrSolveNum', qrSolveNum],
] as const) {
  const res = fn(aFrozen, bFrozen)
  check(
    `${nombre} no muta la matriz A ni el vector b`,
    matEqual(aFrozen, aSnap) && bFrozen.every((v, i) => v === bSnap[i]) && res.x.length === 3,
  )
}

// 6. Errores en español: matriz singular y casi singular
const aSingular = [
  [1, 2, 3],
  [2, 4, 6],
  [1, 1, 1],
]
const bSingular = [1, 2, 3]
for (const [nombre, fn] of [
  ['gaussSolveNum', gaussSolveNum],
  ['luSolveNum', luSolveNum],
  ['qrSolveNum', qrSolveNum],
] as const) {
  check(
    `${nombre} lanza Error en español ante matriz singular`,
    throwsErrorMatching(
      () => fn(aSingular, bSingular),
      (msg) => msg.toLowerCase().includes('singular') && msg.toLowerCase().includes('matriz'),
    ),
  )
}

const aNearSingular = [
  [1, 0],
  [0, 1e-14],
]
for (const [nombre, fn] of [
  ['gaussSolveNum', gaussSolveNum],
  ['luSolveNum', luSolveNum],
  ['qrSolveNum', qrSolveNum],
] as const) {
  check(
    `${nombre} lanza Error en español ante pivote relativo < 1e-12`,
    throwsErrorMatching(
      () => fn(aNearSingular, [1, 1]),
      (msg) => msg.toLowerCase().includes('singular'),
    ),
  )
}

// 7. Cholesky rechaza matrices no simétricas y no definidas positivas con Error en español
check(
  'choleskySolveNum lanza Error en español ante matriz no simétrica',
  throwsErrorMatching(
    () =>
      choleskySolveNum(
        [
          [4, 2],
          [1, 4],
        ],
        [1, 1],
      ),
    (msg) => msg.toLowerCase().includes('simétrica'),
  ),
)
check(
  'choleskySolveNum lanza Error en español ante matriz simétrica no definida positiva',
  throwsErrorMatching(
    () =>
      choleskySolveNum(
        [
          [1, 2],
          [2, 1],
        ],
        [1, 1],
      ),
    (msg) => msg.toLowerCase().includes('definida positiva'),
  ),
)

// 8. Matriz no cuadrada, vacía, b de longitud distinta y valores no finitos lanzan Error en español
const allSolvers = [
  ['gaussSolveNum', gaussSolveNum],
  ['luSolveNum', luSolveNum],
  ['choleskySolveNum', choleskySolveNum],
  ['qrSolveNum', qrSolveNum],
] as const

for (const [nombre, fn] of allSolvers) {
  check(
    `${nombre} rechaza matriz no cuadrada con Error en español`,
    throwsErrorMatching(
      () =>
        fn(
          [
            [1, 2, 3],
            [4, 5, 6],
          ],
          [1, 2],
        ),
      (msg) => msg.toLowerCase().includes('cuadrada'),
    ),
  )
  check(
    `${nombre} rechaza matriz vacía con Error en español`,
    throwsErrorMatching(
      () => fn([], []),
      (msg) => msg.toLowerCase().includes('cuadrada'),
    ),
  )
  check(
    `${nombre} rechaza b de largo distinto con Error en español`,
    throwsErrorMatching(
      () =>
        fn(
          [
            [2, 0],
            [0, 2],
          ],
          [1, 2, 3],
        ),
      (msg) => msg.toLowerCase().includes('dimensiones incompatibles') && msg.includes('2×2'),
    ),
  )
  check(
    `${nombre} rechaza valores no finitos en A con Error en español`,
    throwsErrorMatching(
      () =>
        fn(
          [
            [2, Number.NaN],
            [0, 2],
          ],
          [1, 2],
        ),
      (msg) => msg.toLowerCase().includes('no finito'),
    ),
  )
  check(
    `${nombre} rechaza valores no finitos en b con Error en español`,
    throwsErrorMatching(
      () =>
        fn(
          [
            [2, 0],
            [0, 2],
          ],
          [1, Number.POSITIVE_INFINITY],
        ),
      (msg) => msg.toLowerCase().includes('no finito'),
    ),
  )
}

// 9. Casos borde numéricos: b nulo, escalado extremo y residualRelativo
const resZeroB = gaussSolveNum(aSpd3, [0, 0, 0])
check('gaussSolveNum con b = 0 devuelve x = 0', maxAbsErr(resZeroB.x, [0, 0, 0]) === 0)
check('residualRelativo con b = 0 y x = 0 devuelve 0 (sin NaN)', residualRelativo(aSpd3, [0, 0, 0], [0, 0, 0]) === 0)

const scale = 1e120
const aBig = a3.map((row) => row.map((v) => v * scale))
const bBig = b3.map((v) => v * scale)
check('gaussSolveNum maneja escalado grande (1e120)', maxAbsErr(gaussSolveNum(aBig, bBig).x, x3Star) < 1e-11)
check('luSolveNum maneja escalado grande (1e120)', maxAbsErr(luSolveNum(aBig, bBig).x, x3Star) < 1e-11)

check(
  'residualRelativo rechaza dimensiones incompatibles con Error en español',
  throwsErrorMatching(
    () => residualRelativo(a3, [1, 2], b3),
    (msg) => msg.toLowerCase().includes('dimensiones incompatibles'),
  ),
)

// 10. H-04: salvaguarda de finitud en sustitución hacia adelante (Ly = b) de choleskySolveNum
const aSmallDiagSpd = [
  [1e-250, 0],
  [0, 1e-250],
]
const bOverflowForward = [1e200, 1e200]
check(
  'H-04: choleskySolveNum lanza Error en español si desborda en sustitución hacia adelante (Ly = b)',
  throwsErrorMatching(
    () => choleskySolveNum(aSmallDiagSpd, bOverflowForward),
    (msg) => msg.toLowerCase().includes('desbordó') && msg.toLowerCase().includes('punto flotante'),
  ),
)

if (failed > 0) process.exit(1)
console.log(`\nnumeric: ${passed} comprobaciones pasaron.`)
