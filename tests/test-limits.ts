// Pruebas de límites máximos medidos (src/limits.ts).
import {
  MAX_DIRECT_DIM_BY_METHOD,
  MAX_DIRECT_NUM_DIM,
  MAX_EXACT_DIM,
  MAX_ITER_DIM_BY_METHOD,
  MAX_ITER_NUM_DIM,
  describeLimits,
} from '../src/limits.ts'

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

check('MAX_EXACT_DIM === 6', MAX_EXACT_DIM === 6, `valor=${MAX_EXACT_DIM}`)
check(
  'MAX_DIRECT_NUM_DIM es entero >= 50',
  Number.isInteger(MAX_DIRECT_NUM_DIM) && MAX_DIRECT_NUM_DIM >= 50,
  `valor=${MAX_DIRECT_NUM_DIM}`,
)
check(
  'MAX_ITER_NUM_DIM es entero >= 50',
  Number.isInteger(MAX_ITER_NUM_DIM) && MAX_ITER_NUM_DIM >= 50,
  `valor=${MAX_ITER_NUM_DIM}`,
)
check(
  'MAX_DIRECT_NUM_DIM refleja el corte medido común (500)',
  MAX_DIRECT_NUM_DIM === 500,
  `valor=${MAX_DIRECT_NUM_DIM}`,
)
check(
  'MAX_ITER_NUM_DIM refleja el corte medido común (1000)',
  MAX_ITER_NUM_DIM === 1000,
  `valor=${MAX_ITER_NUM_DIM}`,
)

// H-03: límites directos expuestos por método
check(
  'MAX_DIRECT_DIM_BY_METHOD expone { gauss: 1000, lu: 1000, cholesky: 1000, qr: 500 }',
  MAX_DIRECT_DIM_BY_METHOD.gauss === 1000 &&
    MAX_DIRECT_DIM_BY_METHOD.lu === 1000 &&
    MAX_DIRECT_DIM_BY_METHOD.cholesky === 1000 &&
    MAX_DIRECT_DIM_BY_METHOD.qr === 500,
  `valores=${JSON.stringify(MAX_DIRECT_DIM_BY_METHOD)}`,
)
check(
  'MAX_DIRECT_NUM_DIM es igual al mínimo de los límites por método',
  MAX_DIRECT_NUM_DIM === Math.min(...Object.values(MAX_DIRECT_DIM_BY_METHOD)),
)

// Fix 2: límites iterativos expuestos por método
check(
  'MAX_ITER_DIM_BY_METHOD expone { jacobi: 1000, cg: 2000 }',
  MAX_ITER_DIM_BY_METHOD.jacobi === 1000 &&
    MAX_ITER_DIM_BY_METHOD.cg === 2000,
  `valores=${JSON.stringify(MAX_ITER_DIM_BY_METHOD)}`,
)
check(
  'MAX_ITER_NUM_DIM es igual al mínimo de los límites iterativos por método',
  MAX_ITER_NUM_DIM === Math.min(...Object.values(MAX_ITER_DIM_BY_METHOD)),
)

const desc = describeLimits()
check('describeLimits() devuelve texto no vacío', typeof desc === 'string' && desc.trim().length > 0)
check(
  'describeLimits() menciona el máximo de sistemas directos en español',
  desc.toLowerCase().includes('directos') && desc.includes(`${MAX_DIRECT_NUM_DIM}×${MAX_DIRECT_NUM_DIM}`),
  `desc=${desc}`,
)
check(
  'describeLimits() menciona el máximo de sistemas iterativos en español (1000)',
  desc.toLowerCase().includes('iterativos') && desc.includes(`${MAX_ITER_NUM_DIM}×${MAX_ITER_NUM_DIM}`),
  `desc=${desc}`,
)
check(
  'describeLimits() menciona que Gradiente Conjugado llega hasta 2000×2000',
  desc.includes('Gradiente Conjugado') && desc.includes(`${MAX_ITER_DIM_BY_METHOD.cg}×${MAX_ITER_DIM_BY_METHOD.cg}`),
  `desc=${desc}`,
)
check(
  'describeLimits() advierte sobre precisión o tiempo en sistemas más grandes',
  desc.toLowerCase().includes('tardar') || desc.toLowerCase().includes('precisión'),
  `desc=${desc}`,
)
check(
  'describeLimits() menciona que Gauss, LU y Cholesky llegan más lejos que QR',
  desc.includes('Gauss') &&
    desc.includes('LU') &&
    desc.includes('Cholesky') &&
    desc.includes('QR') &&
    desc.includes('1000×1000') &&
    desc.includes('500×500'),
  `desc=${desc}`,
)

if (failed > 0) process.exit(1)
console.log(`\nlimits: ${passed} comprobaciones pasaron.`)
