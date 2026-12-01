// Pruebas de límites máximos medidos (src/limits.ts).
import {
  MAX_DIRECT_DIM_BY_METHOD,
  MAX_DIRECT_NUM_DIM,
  MAX_EXACT_DIM,
  MAX_ITER_DIM_BY_METHOD,
  MAX_ITER_NUM_DIM,
  describeLimits,
  verificarLimitesMedidos,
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


check(
  'describeLimits() aclara que el máximo de CG se midió sin la verificación previa de definitud positiva (skipSpdCheck)',
  desc.includes('Gradiente Conjugado') &&
    desc.toLowerCase().includes('definitud positiva') &&
    desc.includes('sin la verificación previa'),
  `desc=${desc}`,
)
check(
  'describeLimits() dice que en sistemas grandes la app tampoco repite esa verificación',
  desc.includes('en sistemas grandes la app tampoco repite'),
  `desc=${desc}`,
)
check(
  'describeLimits() precisa que CG solo detecta la no-SPD si la curvatura se vuelve no positiva durante la iteración',
  desc.includes('curvatura') && desc.includes('no positiva'),
  `desc=${desc}`,
)

// verificarLimitesMedidos(): el bench no debe prometer más de lo medido
const medidosExactos = {
  directoPorMetodo: { gauss: 1000, lu: 1000, cholesky: 1000, qr: 500 },
  directoComun: 500,
  iterativoPorMetodo: { jacobi: 1000, cg: 2000 },
  iterativoComun: 1000,
}
check(
  'verificarLimitesMedidos() no reporta discrepancias cuando lo medido coincide con las constantes',
  verificarLimitesMedidos(medidosExactos).length === 0,
  `discrepancias=${JSON.stringify(verificarLimitesMedidos(medidosExactos))}`,
)
check(
  'verificarLimitesMedidos() señala QR cuando lo medido (200) queda por debajo de su constante (500)',
  verificarLimitesMedidos({
    ...medidosExactos,
    directoPorMetodo: { ...medidosExactos.directoPorMetodo, qr: 200 },
  }).some((d) => d.includes('QR') && d.includes('200')),
)
check(
  'verificarLimitesMedidos() señala el máximo directo común cuando lo medido (200) queda por debajo de la constante (500)',
  verificarLimitesMedidos({ ...medidosExactos, directoComun: 200 }).some(
    (d) => d.includes('común') && d.includes('200'),
  ),
)
check(
  'verificarLimitesMedidos() señala CG cuando lo medido (1000) queda por debajo de su constante (2000)',
  verificarLimitesMedidos({
    ...medidosExactos,
    iterativoPorMetodo: { ...medidosExactos.iterativoPorMetodo, cg: 1000 },
  }).some((d) => d.includes('Gradiente Conjugado')),
)
check(
  'verificarLimitesMedidos() señala un máximo común medido que no es el mínimo de sus métodos',
  verificarLimitesMedidos({ ...medidosExactos, directoComun: 1000 }).some((d) =>
    d.includes('mínimo'),
  ),
)
check(
  'verificarLimitesMedidos() acepta un máximo medido mayor que la constante (tope conservador: Jacobi 2000, inestable entre corridas)',
  verificarLimitesMedidos({
    ...medidosExactos,
    iterativoPorMetodo: { ...medidosExactos.iterativoPorMetodo, jacobi: 2000 },
    iterativoComun: 2000,
  }).length === 0,
)


check(
  'verificarLimitesMedidos() señala QR cuando lo medido es infinito (no es un entero finito)',
  verificarLimitesMedidos({
    ...medidosExactos,
    directoPorMetodo: { ...medidosExactos.directoPorMetodo, qr: Number.POSITIVE_INFINITY },
  }).some((d) => d.includes('QR') && d.includes('no es válido')),
)
check(
  'verificarLimitesMedidos() señala CG cuando lo medido es NaN (no es un entero finito)',
  verificarLimitesMedidos({
    ...medidosExactos,
    iterativoPorMetodo: { ...medidosExactos.iterativoPorMetodo, cg: Number.NaN },
  }).some((d) => d.includes('Gradiente Conjugado') && d.includes('no es válido')),
)
check(
  'verificarLimitesMedidos() señala el máximo directo común cuando lo medido es negativo',
  verificarLimitesMedidos({ ...medidosExactos, directoComun: -1 }).some(
    (d) => d.includes('común') && d.includes('no es válido'),
  ),
)
check(
  'verificarLimitesMedidos() con un valor no válido no emite el mensaje confuso del mínimo',
  verificarLimitesMedidos({
    ...medidosExactos,
    iterativoPorMetodo: { ...medidosExactos.iterativoPorMetodo, cg: Number.NaN },
  }).every((d) => !d.includes('mínimo')),
)

if (failed > 0) process.exit(1)
console.log(`\nlimits: ${passed} comprobaciones pasaron.`)
