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

// Pruebas unitarias para uiImport, ejemplos grandes y límites en la interfaz.

import { readFileSync } from 'node:fs'
import {
  decideModoResolucion,
  mountImportBox,
  resumenMatrizGrande,
} from '../src/uiImport.ts'
import {
  SEED_BENCHMARK,
  generarSistemaGrande50,
  generateSpdSystem,
} from '../src/ejemplos.ts'
import {
  choleskySolveNum,
  gaussSolveNum,
  luSolveNum,
  qrSolveNum,
  residualRelativo,
} from '../src/numeric.ts'
import { verifySpdCholesky } from '../src/direct.ts'
import {
  conjugateGradient,
  esDiagonalDominante,
  gaussSeidel,
  jacobi,
  sor,
} from '../src/iterative.ts'
import { PRESETS } from '../src/presets.ts'
import {
  MAX_DIRECT_NUM_DIM,
  MAX_EXACT_DIM,
  MAX_ITER_DIM_BY_METHOD,
  MAX_ITER_NUM_DIM,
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

function maxAbsErr(a: number[], b: number[]): number {
  let best = 0
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i])
    if (d > best) best = d
  }
  return best
}

// 1. decideModoResolucion
check(
  'decideModoResolucion(1) da exacto',
  decideModoResolucion(1) === 'exacto',
)
check(
  `decideModoResolucion(${MAX_EXACT_DIM}) da exacto`,
  decideModoResolucion(MAX_EXACT_DIM) === 'exacto',
)
check(
  'decideModoResolucion(7) da numerico',
  decideModoResolucion(7) === 'numerico',
)
check(
  'decideModoResolucion(50) da numerico',
  decideModoResolucion(50) === 'numerico',
)
check(
  `decideModoResolucion(${MAX_DIRECT_NUM_DIM}) da numerico`,
  decideModoResolucion(MAX_DIRECT_NUM_DIM) === 'numerico',
)
check(
  `decideModoResolucion(${MAX_DIRECT_NUM_DIM + 1}) da error`,
  decideModoResolucion(MAX_DIRECT_NUM_DIM + 1) === 'error',
)
check(
  'decideModoResolucion(0) da error',
  decideModoResolucion(0) === 'error',
)
check(
  'decideModoResolucion(-5) da error',
  decideModoResolucion(-5) === 'error',
)
check(
  'decideModoResolucion(3.5) da error',
  decideModoResolucion(3.5) === 'error',
)
check(
  'decideModoResolucion respeta maxDim personalizado (iterativos hasta 1000)',
  decideModoResolucion(1000, MAX_ITER_NUM_DIM) === 'numerico' &&
    decideModoResolucion(1001, MAX_ITER_NUM_DIM) === 'error',
)
check(
  'decideModoResolucion admite n = 2000 cuando se pasa el máximo de CG (2000)',
  decideModoResolucion(2000, MAX_ITER_DIM_BY_METHOD.cg) === 'numerico',
)
check(
  'decideModoResolucion rechaza n = 2001 cuando maxDim = 2000',
  decideModoResolucion(MAX_ITER_DIM_BY_METHOD.cg + 1, MAX_ITER_DIM_BY_METHOD.cg) === 'error',
)
check(
  'decideModoResolucion rechaza n = 2000 con maxDim por omisión (500)',
  decideModoResolucion(2000) === 'error',
)

// 2. resumenMatrizGrande
const aEjemplo = [
  [1, 2, 3, 4, 5],
  [6, 7, 8, 9, 10],
  [11, 12, 13, 14, 15],
  [16, 17, 18, 19, 20],
]
const resEj = resumenMatrizGrande(aEjemplo, 3, 4)
check('resumenMatrizGrande menciona dimensiones 4×5', resEj.includes('4×5'))
check('resumenMatrizGrande menciona primeras 3 filas', resEj.includes('primeras 3 filas'))
check('resumenMatrizGrande incluye puntos suspensivos para columnas restantes', resEj.includes('…'))
check('resumenMatrizGrande vacía maneja matriz vacía', resumenMatrizGrande([]) === 'Matriz vacía')
check('resumenMatrizGrande vacía maneja [[]]', resumenMatrizGrande([[]]) === 'Matriz vacía')

// resumenMatrizGrande casos de borde: una sola fila, una sola columna, celda 1×1 y sin elipsis
const res1Fila = resumenMatrizGrande([[1, 2, 3]], 3, 4)
check('resumenMatrizGrande 1 fila usa singular «primera fila»', res1Fila.includes('primera fila:'))
check('resumenMatrizGrande 1 fila no usa plural incorrecto «primeras 1 filas»', !res1Fila.includes('primeras 1 filas'))
check('resumenMatrizGrande 1 fila incluye dimensión 1×3 y no añade elipsis de fila', res1Fila.includes('1×3') && !res1Fila.includes('…'))

const res1Col = resumenMatrizGrande([[1], [2], [3]], 3, 4)
check('resumenMatrizGrande 1 col usa «primeras 3 filas» y dimensión 3×1', res1Col.includes('primeras 3 filas:') && res1Col.includes('3×1'))

const res1x1 = resumenMatrizGrande([[42]], 3, 4)
check('resumenMatrizGrande 1×1 produce resumen exacto en singular y sin elipsis', res1x1 === 'Matriz 1×1; primera fila:\n[42]')

const resSinElipsis = resumenMatrizGrande([[1, 2], [3, 4]], 3, 4)
check('resumenMatrizGrande sin elipsis no contiene puntos suspensivos', !resSinElipsis.includes('…') && resSinElipsis.includes('primeras 2 filas:'))

// 3. Sistema 50×50 generado con semilla
const sys50 = generarSistemaGrande50()
check('generarSistemaGrande50 crea matriz 50×50', sys50.a.length === 50 && sys50.a[0].length === 50)
check('generarSistemaGrande50 crea vector b de 50 entradas', sys50.b.length === 50)
check('generarSistemaGrande50 solución conocida x* = [1, ..., 1]', sys50.xStar.every((v) => v === 1))

// Verificación matemática: el sistema 50×50 es SPD pero NO es diagonalmente dominante
const spdCheck50 = verifySpdCholesky(sys50.a)
check(
  'generarSistemaGrande50 es simétrica y definida positiva (SPD, Cholesky descompone con pivotes > 0)',
  spdCheck50.ok,
)
const esDD50 = esDiagonalDominante(sys50.a)
check(
  'generarSistemaGrande50 NO es diagonalmente dominante (esDiagonalDominante da false)',
  !esDD50,
)
const filasViolanDD = sys50.a.filter((row, i) => {
  const diag = Math.abs(row[i])
  let offSum = 0
  for (let j = 0; j < row.length; j++) {
    if (j !== i) offSum += Math.abs(row[j])
  }
  return diag <= offSum
}).length
check(
  'generarSistemaGrande50 tiene 50 de 50 filas violando dominancia diagonal (|a_ii| <= Σ|a_ij|)',
  filasViolanDD === 50,
)

// Solución por Gauss numérico
const resGauss = gaussSolveNum(sys50.a, sys50.b)
const rRelGauss = residualRelativo(sys50.a, resGauss.x, sys50.b)
const errGauss = maxAbsErr(resGauss.x, sys50.xStar)
check(
  'gaussSolveNum en 50×50 da residuo relativo < 1e-10',
  rRelGauss < 1e-10,
  `residuo=${rRelGauss}`,
)
check(
  'gaussSolveNum en 50×50 da error respecto a solución exacta < 1e-8',
  errGauss < 1e-8,
  `err=${errGauss}`,
)
check(
  'gaussSolveNum en 50×50 devuelve tiempoMs >= 0',
  typeof resGauss.tiempoMs === 'number' && resGauss.tiempoMs >= 0,
)

// Solución por LU, Cholesky y QR numéricos
const resLU = luSolveNum(sys50.a, sys50.b)
check('luSolveNum en 50×50 residuo < 1e-10', residualRelativo(sys50.a, resLU.x, sys50.b) < 1e-10)
check('luSolveNum en 50×50 error < 1e-8', maxAbsErr(resLU.x, sys50.xStar) < 1e-8)

const resChol = choleskySolveNum(sys50.a, sys50.b)
check('choleskySolveNum en 50×50 residuo < 1e-10', residualRelativo(sys50.a, resChol.x, sys50.b) < 1e-10)
check('choleskySolveNum en 50×50 error < 1e-8', maxAbsErr(resChol.x, sys50.xStar) < 1e-8)

const resQR = qrSolveNum(sys50.a, sys50.b)
check('qrSolveNum en 50×50 residuo < 1e-10', residualRelativo(sys50.a, resQR.x, sys50.b) < 1e-10)
check('qrSolveNum en 50×50 error < 1e-8', maxAbsErr(resQR.x, sys50.xStar) < 1e-8)

// Solución por métodos iterativos en 50×50
const x0 = new Array<number>(50).fill(0)
const resJacobi = jacobi(sys50.a, sys50.b, x0, 1e-8, 1000)
check('jacobi converge en 50×50', resJacobi.convergio)
check('jacobi en 50×50 residuo < 1e-8', residualRelativo(sys50.a, resJacobi.x, sys50.b) < 1e-8)

const resGS = gaussSeidel(sys50.a, sys50.b, x0, 1e-8, 1000)
check('gaussSeidel converge en 50×50', resGS.convergio)

const resSOR = sor(sys50.a, sys50.b, x0, 1.1, 1e-8, 1000)
check('sor converge en 50×50', resSOR.convergio)

const resCG = conjugateGradient(sys50.a, sys50.b, x0, 1e-8, 1000, { skipSpdCheck: true })
check('conjugateGradient converge en 50×50', resCG.convergio)
check('conjugateGradient en 50×50 residuo < 1e-8', residualRelativo(sys50.a, resCG.x, sys50.b) < 1e-8)

// 4. Preset Matriz 4x4 en src/presets.ts
const preset4x4 = PRESETS.find((p) => p.id === 'matriz-4x4')
check('PRESETS incluye preset matriz-4x4', preset4x4 !== undefined)
check(
  'preset matriz-4x4 tiene dimensiones 4×4',
  preset4x4 !== undefined &&
    preset4x4.a.length === 4 &&
    preset4x4.a.every((row) => row.length === 4),
)

// 5. Explicación del formato Ab visible y textos de UI
const uiImportSrc = readFileSync('src/uiImport.ts', 'utf8')
check(
  'uiImport exporta mountImportBox como función',
  typeof mountImportBox === 'function',
)
check(
  'uiImport contiene explicación exacta del formato Ab para sistema con "ÚLTIMA columna"',
  uiImportSrc.includes('El archivo es la matriz aumentada: cada fila trae los coeficientes de A y la ÚLTIMA columna es b.') &&
    uiImportSrc.includes('ÚLTIMA columna') &&
    uiImportSrc.includes('significa 2x + y = 7'),
)
check(
  'uiImport contiene explicación exacta del formato para matriz',
  uiImportSrc.includes('El archivo es la matriz tal cual, una fila por línea.'),
)
check(
  'uiImport contiene ejemplo 2×2 completo',
  uiImportSrc.includes('2   1   7') && uiImportSrc.includes('1  -1  -1'),
)
check(
  'uiImport contiene selector condicional para libro con más de una hoja',
  uiImportSrc.includes('El libro trae') && uiImportSrc.includes('hojas: elige cuál importar'),
)
check(
  'uiImport contiene tracking linealalrl-import',
  uiImportSrc.includes("opciones.track('linealalrl-import'"),
)

// 6. Integración en uiDirect y uiIterative
const uiDirectSrc = readFileSync('src/uiDirect.ts', 'utf8')
check(
  'uiDirect incluye describeLimits() visible',
  uiDirectSrc.includes('${describeLimits()}'),
)
check(
  'uiDirect incluye aviso para sistemas mayores de 6x6',
  uiDirectSrc.includes('Para sistemas mayores de 6×6, importa un archivo o pega el sistema.'),
)
check(
  'uiDirect incluye botón "Probar con un sistema grande"',
  uiDirectSrc.includes('Probar con un sistema grande'),
)
check(
  'uiDirect incluye aviso textual de sistema grande',
  uiDirectSrc.includes(
    'Sistema grande (${n}×${n}): cálculo en punto flotante, sin pasos ni fracciones exactas. Los pasos y las fracciones solo están disponibles hasta 6×6.',
  ),
)

const uiIterativeSrc = readFileSync('src/uiIterative.ts', 'utf8')
check(
  'uiIterative incluye describeLimits() visible',
  uiIterativeSrc.includes('${describeLimits()}'),
)
check(
  'uiIterative incluye aviso para sistemas mayores de 6x6',
  uiIterativeSrc.includes('Para sistemas mayores de 6×6, importa un archivo o pega el sistema.'),
)
check(
  'uiIterative incluye botón "Probar con un sistema grande"',
  uiIterativeSrc.includes('Probar con un sistema grande'),
)
check(
  'uiIterative incluye aviso textual de sistema grande',
  uiIterativeSrc.includes(
    'Sistema grande (${n}×${n}): cálculo en punto flotante, sin pasos ni fracciones exactas. Los pasos y las fracciones solo están disponibles hasta 6×6.',
  ),
)

// 7. Integración en ui.ts (Matrices)
const uiSrc = readFileSync('src/ui.ts', 'utf8')
check(
  'ui.ts monta mountImportBox en modo matriz',
  uiSrc.includes("mountImportBox({\n    modo: 'matriz'"),
)
check(
  'ui.ts avisa en español cuando matriz excede 6x6 en operaciones con pasos',
  uiSrc.includes(
    'Esta matriz es de ${f}×${c}: las operaciones con pasos solo llegan hasta 6×6.',
  ),
)

// 8. Sugerencias rl-suggest
const mainSrc = readFileSync('src/main.ts', 'utf8')
check('main.ts importa renderSuggestBox', mainSrc.includes("import { renderSuggestBox } from 'rl-suggest'"))
check('main.ts monta suggest-box', mainSrc.includes("renderSuggestBox(suggestBoxEl"))
check('main.ts incluye track linealalrl-suggest-send', mainSrc.includes("'linealalrl-suggest-send'"))

const styleSrc = readFileSync('src/style.css', 'utf8')
check('style.css define .linealalrl-suggest-wrap', styleSrc.includes('.linealalrl-suggest-wrap'))

const dockerfileSrc = readFileSync('Dockerfile', 'utf8')
check(
  'Dockerfile incluye RUN apk add --no-cache git antes de npm install/ci',
  dockerfileSrc.includes('RUN apk add --no-cache git') &&
    dockerfileSrc.indexOf('RUN apk add --no-cache git') < dockerfileSrc.indexOf('npm ci'),
)

check(
  'uiDirect incluye hint de pegado con referencia a Gauss/LU/Cholesky hasta 1000×1000',
  uiDirectSrc.includes('MAX_DIRECT_DIM_BY_METHOD.gauss') && uiDirectSrc.includes('direct-paste-hint'),
)
check(
  'uiIterative incluye hint de pegado con referencia a CG hasta 2000×2000',
  uiIterativeSrc.includes('MAX_ITER_DIM_BY_METHOD.cg') && uiIterativeSrc.includes('iter-paste-hint'),
)
check(
  'uiIterative runSolveLarge llama markResultStale ante parámetros inválidos',
  uiIterativeSrc.includes('runSolveLarge') && uiIterativeSrc.includes('markResultStale()'),
)

const limitsSrc = readFileSync('src/limits.ts', 'utf8')
check(
  'limits.ts documenta que los máximos por método son de referencia/benchmark y la UI aplica límite común',
  limitsSrc.includes('referencia empírica y benchmark') &&
    limitsSrc.includes('límite común conservador'),
)

const ejemplosSrc = readFileSync('src/ejemplos.ts', 'utf8')
check(
  'ejemplos.ts aclara explícitamente en JSDoc que el ejemplo 50×50 no es diagonal dominante pero converge por ser SPD',
  ejemplosSrc.includes('No es diagonalmente dominante: es SPD bien condicionada') &&
    ejemplosSrc.includes('CG es el método natural'),
)

// 9. Importación rectangular y frase de límite para Regresión
const uiRegressionSrc = readFileSync('src/uiRegression.ts', 'utf8')
check(
  'uiRegression monta mountImportBox con permitirRectangular: true',
  uiRegressionSrc.includes('permitirRectangular: true'),
)
check(
  'uiImport admite fraseLimite para redactar el mensaje de límite por método',
  uiImportSrc.includes('fraseLimite?: string') &&
    uiImportSrc.includes('fraseLimiteMensaje(opciones)'),
)
check(
  'uiRegression pasa fraseLimite de regresión al importador',
  uiRegressionSrc.includes("fraseLimite: 'la regresión llega'"),
)

if (failed > 0) process.exit(1)
console.log(`\nuiImport: ${passed} comprobaciones pasaron.`)
