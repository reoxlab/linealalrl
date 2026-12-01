// Pruebas de mínimos cuadrados por QR (src/regression.ts).
import { minimosCuadrados } from '../src/regression.ts'
import { dividirAumentada } from '../src/importers/augmented.ts'

let passed = 0
let failed = 0

/** Registra si cond pasa bajo el nombre name. Añade extra si falla. No devuelve datos. */
function check(name: string, cond: boolean, extra = ''): void {
  if (cond) {
    passed++
    console.log(`ok ${passed + failed} - ${name}`)
  } else {
    failed++
    console.log(`FAIL ${passed + failed} - ${name} ${extra}`)
  }
}

/** Ejecuta fn y devuelve si el error lanzado contiene el mensaje esperado por patron. */
function throws(fn: () => unknown, patron: RegExp): boolean {
  try {
    fn()
    return false
  } catch (err) {
    return err instanceof Error && patron.test(err.message)
  }
}

/** Compara a y b componente a componente con tolerancia absoluta de 1e-9. Devuelve si coinciden. */
function cercanos(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (!(Math.abs(a[i] - b[i]) <= 1e-9)) return false
  }
  return true
}

const a = [[1, 0], [1, 1], [1, 2]]
const compatible = minimosCuadrados(a, [2, 5, 8])
check('Sobredeterminado compatible da x = (2, 3) y residuo cero', cercanos(compatible.x, [2, 3]) &&
  cercanos(compatible.residuo, [0, 0, 0]) && compatible.normaResiduo <= 1e-9)

const b = [1, 4, 4]
const incompatible = minimosCuadrados(a, b)
// Las ecuaciones normales son 3x₁ + 3x₂ = 9 y 3x₁ + 5x₂ = 12.
// De ahí x₁ = x₂ = 3/2, r = (−1/2, 1, −1/2) y ‖r‖₂ = √(3/2).
check('Ajuste de recta da x = (3/2, 3/2)', cercanos(incompatible.x, [1.5, 1.5]))
check('Ajuste de recta da norma de residuo √(3/2)', cercanos([incompatible.normaResiduo], [Math.sqrt(1.5)]))

const cuadrado = minimosCuadrados([[2, 1], [1, -1]], [7, -1])
check('Sistema cuadrado da x = (2, 3)', cercanos(cuadrado.x, [2, 3]))

/** Resuelve con columnas proporcionales para comprobar el error de rango. No recibe parámetros. */
function resolverDependiente(): void {
  minimosCuadrados([[1, 2], [2, 4], [3, 6]], [0, 1, 2])
}

/** Resuelve con b de longitud incorrecta para comprobar el diagnóstico. No recibe parámetros. */
function resolverBIncompatible(): void {
  minimosCuadrados(a, [1, 2])
}

/** Resuelve con NaN en A para comprobar el diagnóstico. No recibe parámetros. */
function resolverNaN(): void {
  minimosCuadrados([[NaN]], [1])
}

/** Resuelve con infinito en b para comprobar el diagnóstico. No recibe parámetros. */
function resolverInfinito(): void {
  minimosCuadrados([[1]], [Infinity])
}

/** Resuelve con menos ecuaciones que incógnitas para comprobar el diagnóstico. No recibe parámetros. */
function resolverSubdeterminado(): void {
  minimosCuadrados([[1, 2]], [1])
}

/** Resuelve un sistema sin filas para comprobar el diagnóstico. No recibe parámetros. */
function resolverVacio(): void {
  minimosCuadrados([], [])
}

/** Resuelve con filas de distinta longitud para comprobar el diagnóstico. No recibe parámetros. */
function resolverIrregular(): void {
  minimosCuadrados([[1, 2], [3]], [4, 5])
}

check('Rechaza columnas dependientes', throws(resolverDependiente, /rango deficiente|dependientes/i))
check('Rechaza longitud incorrecta de b', throws(resolverBIncompatible, /dimensiones incompatibles.*vector b/i))
check('Rechaza NaN en A', throws(resolverNaN, /no finito/i))
check('Rechaza infinito en b', throws(resolverInfinito, /no finito/i))
check('Rechaza sistemas subdeterminados', throws(resolverSubdeterminado, /tantas ecuaciones como incógnitas/i))
check('Rechaza A vacía', throws(resolverVacio, /vacía/i))
check('Rechaza A con filas irregulares', throws(resolverIrregular, /filas.*misma longitud/i))

const residuoRecalculado: number[] = []
let sumaCuadrados = 0
for (let i = 0; i < a.length; i++) {
  const ri = b[i] - (a[i][0] * incompatible.x[0] + a[i][1] * incompatible.x[1])
  residuoRecalculado.push(ri)
  sumaCuadrados += ri * ri
}
check('Residuo devuelto coincide con b − Ax', cercanos(incompatible.residuo, residuoRecalculado))
check('Norma devuelta coincide con la raíz de la suma de cuadrados',
  cercanos([incompatible.normaResiduo], [Math.sqrt(sumaCuadrados)]))

const aumentada = [[1, 0, 1], [1, 1, 4], [1, 2, 4]]
const importada = dividirAumentada(aumentada, 'sistema', true)
check('La importación rectangular separa b y conserva el ajuste',
  importada.ok && importada.b !== undefined && cercanos(importada.b, b) &&
  cercanos(minimosCuadrados(importada.a, importada.b).x, incompatible.x))
check('La importación de sistemas sigue exigiendo A cuadrada por defecto',
  !dividirAumentada(aumentada, 'sistema').ok)

// Casos de escala del criterio de rango (revisión Hydrogen, hallazgo alto):
// el umbral se compara con la norma de la propia columna, no con la
// diagonal máxima global.

/** Resuelve columnas ortogonales de escalas dispares (falso positivo anterior). No recibe parámetros. */
function resolverEscalaDispar(): void {
  minimosCuadrados([[1e16, 0], [0, 1], [0, 0]], [1e16, 1, 0])
}

const escalaDispar = minimosCuadrados([[1e16, 0], [0, 1], [0, 0]], [1e16, 1, 0])
check('Acepta columnas ortogonales con escalas dispares (1e16 y 1)',
  cercanos(escalaDispar.x, [1, 1]) && escalaDispar.normaResiduo <= 1e-9)

/** Resuelve una columna casi colineal con κ ≈ 1e26 (falso negativo anterior). No recibe parámetros. */
function resolverCasiColineal(): void {
  minimosCuadrados([[1, 1e10], [0, 1e-6], [0, 0]], [1, 1, 0])
}
check('Rechaza columna casi colineal aunque su |Rii| sea grande en absoluto',
  throws(resolverCasiColineal, /rango deficiente.*columna 2/i))

/** Resuelve columnas proporcionales con escala grande. No recibe parámetros. */
function resolverDependienteEscalado(): void {
  minimosCuadrados([[1e8, 2e8], [2e8, 4e8], [3e8, 6e8]], [1, 2, 3])
}
check('Rechaza columnas proporcionales con escala 1e8',
  throws(resolverDependienteEscalado, /rango deficiente/i))

// Escalas extremas sin desbordamiento ni subdesbordamiento.
const escalaGrande = minimosCuadrados([[1e150, 0], [0, 1e150], [0, 0]], [1e150, 1e150, 0])
check('Resuelve con escala 1e150 sin desbordar',
  cercanos(escalaGrande.x, [1, 1]) && escalaGrande.normaResiduo <= 1e-9)
const escalaPequena = minimosCuadrados([[1e-150, 0], [0, 1e-150], [0, 0]], [1e-150, 1e-150, 0])
check('Resuelve con escala 1e-150 sin subdesbordar',
  cercanos(escalaPequena.x, [1, 1]) && escalaPequena.normaResiduo <= 1e-150)

// Hilbert 3×3: mal condicionada pero de rango completo; A·[3, -24, 30]ᵀ = [1, 1, 1]ᵀ.
const hilbert = minimosCuadrados(
  [[1, 1 / 2, 1 / 3], [1 / 2, 1 / 3, 1 / 4], [1 / 3, 1 / 4, 1 / 5]],
  [1, 1, 1],
)
check('Resuelve Hilbert 3×3 (mal condicionada, rango completo)',
  cercanos(hilbert.x, [3, -24, 30]) && hilbert.normaResiduo <= 1e-9)

// No-mutación de entradas: en modo estricto, mutar un arreglo congelado lanza.
const aCongelada = [[1, 0], [1, 1], [1, 2]]
const bCongelado = [1, 4, 4]
for (const fila of aCongelada) Object.freeze(fila)
Object.freeze(aCongelada)
Object.freeze(bCongelado)
const congelado = minimosCuadrados(aCongelada, bCongelado)
check('No muta a ni b (Object.freeze)',
  cercanos(congelado.x, [1.5, 1.5]) && cercanos(aCongelada[0], [1, 0]) && cercanos(bCongelado, [1, 4, 4]))

// Los mensajes de error incluyen coordenadas y dimensiones.
check('El error de fila irregular indica la fila y sus columnas',
  throws(resolverIrregular, /fila 2.*1 columnas.*2/i))
check('El error subdeterminado indica las dimensiones m×n',
  throws(resolverSubdeterminado, /1×2/i))
check('El error de b no finito indica la posición',
  throws(resolverInfinito, /posición 1/i))
check('El error de rango deficiente indica la columna',
  throws(resolverDependiente, /columna 2/i))

// dividirAumentada con una sola columna y permitirRectangular: true.
check('dividirAumentada rechaza 1 columna aun con permitirRectangular: true',
  !dividirAumentada([[1], [2]], 'sistema', true).ok)

if (failed > 0) process.exit(1)
console.log(`\nregresión: ${passed} comprobaciones pasaron.`)
