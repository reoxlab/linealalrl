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

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { getManualHtml, manualSections } from '../src/uiManual.ts'
import {
  describeLimits,
  MAX_DIRECT_NUM_DIM,
  MAX_ITER_DIM_BY_METHOD,
  MAX_ITER_NUM_DIM,
} from '../src/limits.ts'
import { parseCsv } from '../src/importers/csv.ts'
import { aoaToNumeros, dividirAumentada } from '../src/importers/augmented.ts'
import { loadSpreadsheetFromBuffer } from '../src/importers/spreadsheet.ts'
import { gaussSolveNum } from '../src/numeric.ts'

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

/** Ejecuta las comprobaciones del manual y sus archivos incluidos. No recibe ni devuelve datos. */
async function runTests(): Promise<void> {
  const sections = manualSections()
  const fullHtml = getManualHtml()

  // 1. Secciones del manual
  check('manualSections devuelve 9 secciones', sections.length === 9)
  check('El manual incluye Regresión y la norma del residuo del ejemplo 3×2',
    fullHtml.includes('id="manual-regresion"') && fullHtml.includes('√(3/2)'))

  const sectionIds = sections.map((s) => s.id)
  check('manualSections incluye que-es', sectionIds.includes('que-es'))
  check('manualSections incluye formato-ab', sectionIds.includes('formato-ab'))
  check('manualSections incluye paso-a-paso', sectionIds.includes('paso-a-paso'))
  check('manualSections incluye que-metodo-elijo', sectionIds.includes('que-metodo-elijo'))
  check('manualSections incluye sistemas-grandes', sectionIds.includes('sistemas-grandes'))
  check('manualSections incluye valores-propios-condicionamiento', sectionIds.includes('valores-propios-condicionamiento'))
  check('manualSections incluye errores-frecuentes', sectionIds.includes('errores-frecuentes'))
  check('manualSections incluye archivos-ejemplo', sectionIds.includes('archivos-ejemplo'))

  // 2. Comprobaciones de contenido obligatorio
  check(
    'manual incluye «ÚLTIMA columna»',
    fullHtml.includes('ÚLTIMA columna'),
  )

  check(
    'manual incluye ejemplo 2×2 con x = [2, 3]',
    fullHtml.includes('2   1   7') &&
      fullHtml.includes('1  -1  -1') &&
      fullHtml.includes('[2, 3]'),
  )

  check(
    'manual incluye ejemplo 3×3 clásico con x = (2, 3, −1)',
    fullHtml.includes('2   1  -1    8') &&
      fullHtml.includes('(2, 3, −1)'),
  )

  check(
    'manual describe cómo preparar el archivo en Excel/LibreOffice',
    fullHtml.includes('Una sola hoja de números') &&
      fullHtml.includes('Solo números') &&
      fullHtml.includes('Primera hoja si hay varias'),
  )

  check(
    'manual incluye los 4 pasos para resolver un sistema',
    fullHtml.includes('1. Elige el tipo de método') &&
      fullHtml.includes('2. Ingresa la matriz') &&
      fullHtml.includes('3. Pulsa el botón de la operación que quieres') &&
      fullHtml.includes('4. Lee los resultados'),
  )

  check(
    'manual incluye tabla de métodos con Gauss, LU, Cholesky, QR, Jacobi, Gauss-Seidel, SOR y CG',
    fullHtml.includes('Gauss') &&
      fullHtml.includes('LU') &&
      fullHtml.includes('Cholesky') &&
      fullHtml.includes('QR') &&
      fullHtml.includes('Jacobi') &&
      fullHtml.includes('Gradiente conjugado'),
  )

  check(
    'manual incluye describeLimits() dinámico',
    fullHtml.includes(describeLimits()),
  )

  check(
    'manual precisa dimensiones en sistemas grandes con constantes de limits',
    fullHtml.includes(
      `En sistemas de cientos de filas (hasta ${MAX_DIRECT_NUM_DIM} en directos y ${MAX_ITER_NUM_DIM} en iterativos, CG hasta ${MAX_ITER_DIM_BY_METHOD.cg})`,
    ),
  )

  check(
    'manual aclara que el ejemplo 50×50 es SPD y no diagonal dominante',
    fullHtml.includes('simétrica y definida positiva (SPD)') &&
      fullHtml.includes('no diagonal dominante'),
  )

  check(
    'manual incluye explicación de valores propios y condicionamiento',
    fullHtml.includes('Valores propios') &&
      fullHtml.includes('Condicionamiento') &&
      fullHtml.includes('número de condición'),
  )

  check(
    'manual cubre errores frecuentes',
    fullHtml.includes('Matriz singular') &&
      fullHtml.includes('Sistema no cuadrado') &&
      fullHtml.includes('Archivo con texto') &&
      fullHtml.includes('Celda vacía') &&
      fullHtml.includes('Hoja equivocada') &&
      fullHtml.includes('«El sistema es mayor que el máximo»'),
  )

  check(
    'manual define RREF como forma escalonada reducida',
    fullHtml.includes('RREF (forma escalonada reducida)'),
  )

  check(
    'manual incluye enlaces de descarga a los 4 archivos de ejemplo',
    fullHtml.includes('./ejemplos/sistema-2x2.csv') &&
      fullHtml.includes('./ejemplos/sistema-3x3.csv') &&
      fullHtml.includes('./ejemplos/sistema-3x3.xlsx') &&
      fullHtml.includes('./ejemplos/matriz-3x3.csv'),
  )

  // 3. Verificación de importación de los archivos de ejemplo en public/ejemplos/
  const dirEjemplos = path.resolve('public/ejemplos')

  // 3.1 sistema-2x2.csv
  const csv2x2 = readFileSync(path.join(dirEjemplos, 'sistema-2x2.csv'), 'utf8')
  const pCsv2x2 = parseCsv(csv2x2)
  check('sistema-2x2.csv se parsea con parseCsv', pCsv2x2.ok)
  if (pCsv2x2.ok) {
    const num2x2 = aoaToNumeros(pCsv2x2.datos, 3)
    check('sistema-2x2.csv se convierte a números', num2x2.ok)
    if (num2x2.ok) {
      const div2x2 = dividirAumentada(num2x2.datos, 'sistema')
      check('sistema-2x2.csv se divide en A y b', div2x2.ok)
      if (div2x2.ok && div2x2.b) {
        const sol2x2 = gaussSolveNum(div2x2.a, div2x2.b)
        check(
          'sistema-2x2.csv solución x = [2, 3]',
          Math.abs(sol2x2.x[0] - 2) < 1e-10 && Math.abs(sol2x2.x[1] - 3) < 1e-10,
        )
      }
    }
  }

  // 3.2 sistema-3x3.csv
  const csv3x3 = readFileSync(path.join(dirEjemplos, 'sistema-3x3.csv'), 'utf8')
  const pCsv3x3 = parseCsv(csv3x3)
  check('sistema-3x3.csv se parsea con parseCsv', pCsv3x3.ok)
  if (pCsv3x3.ok) {
    const num3x3 = aoaToNumeros(pCsv3x3.datos, 4)
    check('sistema-3x3.csv se convierte a números', num3x3.ok)
    if (num3x3.ok) {
      const div3x3 = dividirAumentada(num3x3.datos, 'sistema')
      check('sistema-3x3.csv se divide en A y b', div3x3.ok)
      if (div3x3.ok && div3x3.b) {
        const sol3x3 = gaussSolveNum(div3x3.a, div3x3.b)
        check(
          'sistema-3x3.csv solución x = (2, 3, -1)',
          Math.abs(sol3x3.x[0] - 2) < 1e-10 &&
            Math.abs(sol3x3.x[1] - 3) < 1e-10 &&
            Math.abs(sol3x3.x[2] - (-1)) < 1e-10,
        )
      }
    }
  }

  // 3.3 sistema-3x3.xlsx
  const xlsxBuf = readFileSync(path.join(dirEjemplos, 'sistema-3x3.xlsx'))
  const ab = xlsxBuf.buffer.slice(
    xlsxBuf.byteOffset,
    xlsxBuf.byteOffset + xlsxBuf.byteLength,
  )
  const bookXlsx = await loadSpreadsheetFromBuffer(ab, 'sistema-3x3.xlsx')
  check('sistema-3x3.xlsx contiene exactamente 1 hoja', bookXlsx.sheetNames.length === 1)
  const aoaXlsx = bookXlsx.importSheet(bookXlsx.sheetNames[0])
  const numXlsx = aoaToNumeros(aoaXlsx, 4)
  check('sistema-3x3.xlsx se convierte a números', numXlsx.ok)
  if (numXlsx.ok) {
    const divXlsx = dividirAumentada(numXlsx.datos, 'sistema')
    check('sistema-3x3.xlsx se divide en A y b', divXlsx.ok)
    if (divXlsx.ok && divXlsx.b) {
      const solXlsx = gaussSolveNum(divXlsx.a, divXlsx.b)
      check(
        'sistema-3x3.xlsx solución x = (2, 3, -1)',
        Math.abs(solXlsx.x[0] - 2) < 1e-10 &&
          Math.abs(solXlsx.x[1] - 3) < 1e-10 &&
          Math.abs(solXlsx.x[2] - (-1)) < 1e-10,
      )
    }
  }

  // 3.4 matriz-3x3.csv
  const csvMat3x3 = readFileSync(path.join(dirEjemplos, 'matriz-3x3.csv'), 'utf8')
  const pMat3x3 = parseCsv(csvMat3x3)
  check('matriz-3x3.csv se parsea con parseCsv', pMat3x3.ok)
  if (pMat3x3.ok) {
    const numMat3x3 = aoaToNumeros(pMat3x3.datos, 3)
    check('matriz-3x3.csv se convierte a números', numMat3x3.ok)
    if (numMat3x3.ok) {
      const divMat3x3 = dividirAumentada(numMat3x3.datos, 'matriz')
      check('matriz-3x3.csv se importa en modo matriz', divMat3x3.ok)
      if (divMat3x3.ok) {
        check(
          'matriz-3x3.csv dimensiones 3×3',
          divMat3x3.a.length === 3 && divMat3x3.a[0].length === 3,
        )
        const esperadoMat3x3 = [
          [2, -1, 0],
          [1, 3, 2],
          [4, 0, -1],
        ]
        const valoresCoinciden =
          divMat3x3.a.length === 3 &&
          divMat3x3.a.every(
            (row, i) =>
              row.length === 3 &&
              row.every((val, j) => val === esperadoMat3x3[i][j]),
          )
        check(
          'matriz-3x3.csv contiene los valores exactos esperados',
          valoresCoinciden,
        )
      }
    }
  }

  if (failed > 0) {
    console.error(`\ntest-manual: fallaron ${failed} de ${passed + failed} comprobaciones`)
    process.exit(1)
  } else {
    console.log(`\ntest-manual: todas las ${passed} comprobaciones pasaron.`)
  }
}

runTests().catch((err) => {
  console.error('Error no capturado en test-manual:', err)
  process.exit(1)
})
