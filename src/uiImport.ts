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

// Componente reutilizable de importación de archivos (XLSX, XLS, ODS, CSV) para LinealAlRL.

import { aoaToNumeros, dividirAumentada } from './importers/augmented.ts'
import { parseCsv } from './importers/csv.ts'
import { type SpreadsheetBook, loadSpreadsheet } from './importers/spreadsheet.ts'
import { MAX_DIRECT_NUM_DIM, MAX_EXACT_DIM, MAX_ITER_NUM_DIM } from './limits.ts'
import type { TrackFn } from './ui.ts'

export interface MountImportBoxOptions {
  modo: 'sistema' | 'matriz'
  maxDim: number
  permitirRectangular?: boolean
  /** Frase «sujeto + verbo» para el mensaje de límite (p. ej. 'la regresión llega'); por defecto usa el nombre de familia del método. */
  fraseLimite?: string
  alImportar: (a: number[][], b?: number[]) => void
  alError: (mensaje: string) => void
  track: TrackFn
}

/**
 * Decide la estrategia de resolución según la dimensión n:
 * - 'exacto' si n <= 6 (MAX_EXACT_DIM)
 * - 'numerico' si 6 < n <= maxDim
 * - 'error' si n < 1 o n > maxDim
 */
export function decideModoResolucion(
  n: number,
  maxDim: number = MAX_DIRECT_NUM_DIM,
): 'exacto' | 'numerico' | 'error' {
  if (!Number.isInteger(n) || n < 1 || n > maxDim) {
    return 'error'
  }
  if (n <= MAX_EXACT_DIM) {
    return 'exacto'
  }
  return 'numerico'
}

/**
 * Genera un resumen legible de una matriz grande mostrando sus dimensiones
 * y hasta las primeras maxFilas filas y maxCols columnas.
 */
export function resumenMatrizGrande(
  a: number[][],
  maxFilas = 3,
  maxCols = 4,
): string {
  const f = a.length
  const c = f > 0 && Array.isArray(a[0]) ? a[0].length : 0
  if (f === 0 || c === 0) return 'Matriz vacía'

  const filasMuestra = Math.min(f, maxFilas)
  const colsMuestra = Math.min(c, maxCols)

  const lineas: string[] = []
  for (let i = 0; i < filasMuestra; i++) {
    const row = a[i] ?? []
    const vals = row.slice(0, colsMuestra).map((v) => {
      if (Number.isInteger(v)) return String(v)
      return Number(v.toFixed(4)).toString()
    })
    const restoCols = c > maxCols ? ', …' : ''
    lineas.push(`[${vals.join(', ')}${restoCols}]`)
  }
  if (f > maxFilas) {
    lineas.push('…')
  }
  const etiquetaFilas =
    filasMuestra === 1 ? 'primera fila' : `primeras ${filasMuestra} filas`
  return `Matriz ${f}×${c}; ${etiquetaFilas}:\n` + lineas.join('\n')
}

function getSolverFamilyName(maxDim: number): string {
  if (maxDim === MAX_ITER_NUM_DIM) return 'los sistemas iterativos'
  if (maxDim === MAX_DIRECT_NUM_DIM) return 'los sistemas directos'
  return 'este método'
}

/**
 * Devuelve la frase «sujeto + verbo» del mensaje de límite de dimensión:
 * la opción fraseLimite si se pasó, o el nombre de familia del método con
 * el verbo en plural. Recibe las opciones y devuelve texto.
 */
function fraseLimiteMensaje(opciones: MountImportBoxOptions): string {
  if (opciones.fraseLimite !== undefined) return opciones.fraseLimite
  return `${getSolverFamilyName(opciones.maxDim)} llegan`
}

/**
 * Devuelve la caja de importación de archivos configurada por opciones.
 * En modo sistema se muestra el formato Ab y se exige una matriz A cuadrada
 * salvo si opciones.permitirRectangular está activo.
 */
export function mountImportBox(opciones: MountImportBoxOptions): HTMLElement {
  const box = document.createElement('div')
  box.className = 'la-paste-box la-import-box'

  const labelTitle = document.createElement('label')
  labelTitle.className = 'la-field-label'
  labelTitle.textContent =
    opciones.modo === 'sistema'
      ? 'Importar sistema desde archivo'
      : 'Importar matriz desde archivo'
  box.appendChild(labelTitle)

  // Explicación del formato Ab, SIEMPRE VISIBLE
  const explBox = document.createElement('div')
  explBox.className = 'la-import-expl'

  if (opciones.modo === 'sistema') {
    explBox.innerHTML = `
      <p class="la-hint la-import-p">
        El archivo es la matriz aumentada: cada fila trae los coeficientes de A y la ÚLTIMA columna es b. Ejemplo: la fila <code>2 1 7</code> significa 2x + y = 7.
      </p>
      <div class="la-import-example-card">
        <span class="la-import-example-title">Ejemplo 2×2 completo (x = [2, 3]):</span>
        <pre class="la-import-code">2   1   7\n1  -1  -1</pre>
      </div>
      <div class="la-import-download-links">
        <span class="la-hint">Descargar ejemplos:</span>
        <a class="la-link" href="./ejemplos/sistema-2x2.csv" download="sistema-2x2.csv">2×2 (.csv)</a> ·
        <a class="la-link" href="./ejemplos/sistema-3x3.csv" download="sistema-3x3.csv">3×3 (.csv)</a> ·
        <a class="la-link" href="./ejemplos/sistema-3x3.xlsx" download="sistema-3x3.xlsx">3×3 (.xlsx)</a>
      </div>
    `
  } else {
    explBox.innerHTML = `
      <p class="la-hint la-import-p">
        El archivo es la matriz tal cual, una fila por línea.
      </p>
      <div class="la-import-example-card">
        <span class="la-import-example-title">Ejemplo 2×2 completo:</span>
        <pre class="la-import-code">2   1\n1  -1</pre>
      </div>
      <div class="la-import-download-links">
        <span class="la-hint">Descargar ejemplo:</span>
        <a class="la-link" href="./ejemplos/matriz-3x3.csv" download="matriz-3x3.csv">Matriz 3×3 (.csv)</a>
      </div>
    `
  }
  box.appendChild(explBox)

  // Controles de archivo
  const fileInput = document.createElement('input')
  fileInput.type = 'file'
  fileInput.accept = '.xlsx,.xls,.ods,.csv'
  fileInput.className = 'la-file-input'
  fileInput.style.display = 'none'

  const btnImport = document.createElement('button')
  btnImport.type = 'button'
  btnImport.className = 'la-btn la-btn--sm'
  btnImport.textContent = 'Importar archivo'

  const fileNameSpan = document.createElement('span')
  fileNameSpan.className = 'la-feedback'

  const actions = document.createElement('div')
  actions.className = 'la-paste-actions'
  actions.appendChild(btnImport)
  actions.appendChild(fileNameSpan)
  actions.appendChild(fileInput)
  box.appendChild(actions)

  const helpHint = document.createElement('p')
  helpHint.className = 'la-hint'
  helpHint.textContent =
    'Formatos compatibles: hojas de cálculo (.xlsx, .xls, .ods) o texto separado por comas (.csv).'
  box.appendChild(helpHint)

  // Selector de hojas (solo visible si el libro trae > 1 hoja)
  const sheetWrap = document.createElement('div')
  sheetWrap.className = 'la-import-sheet-wrap'
  sheetWrap.hidden = true

  const sheetLabel = document.createElement('label')
  sheetLabel.className = 'la-field-label'
  sheetWrap.appendChild(sheetLabel)

  const sheetSelect = document.createElement('select')
  sheetSelect.className = 'la-select la-select--compact'
  sheetWrap.appendChild(sheetSelect)
  box.appendChild(sheetWrap)

  // Banner de error del componente
  const errorBanner = document.createElement('div')
  errorBanner.className = 'la-error-banner'
  errorBanner.setAttribute('role', 'alert')
  errorBanner.hidden = true
  box.appendChild(errorBanner)

  function mostrarError(msg: string): void {
    errorBanner.textContent = msg
    errorBanner.hidden = false
    opciones.alError(msg)
  }

  function limpiarError(): void {
    errorBanner.textContent = ''
    errorBanner.hidden = true
  }

  /**
   * Convierte las celdas de aoa, separa A y b según las opciones y notifica la
   * importación con su formato o el error. No devuelve datos al llamador.
   */
  async function procesarMatrizNumerica(
    aoa: unknown[][],
    formato: string,
  ): Promise<void> {
    // Para modo sistema, la matriz aumentada tiene A cols + 1 (col b)
    const aoaMaxDim =
      opciones.modo === 'sistema' ? opciones.maxDim + 1 : opciones.maxDim
    const numRes = aoaToNumeros(aoa, aoaMaxDim)

    if (!numRes.ok) {
      // Si la dimensión superó el límite, redactamos el aviso con la dimensión exacta de A
      if (
        numRes.error.includes('supera el tamaño máximo') ||
        numRes.error.includes('el máximo permitido es')
      ) {
        const filas = aoa.filter((r) => Array.isArray(r) && r.length > 0).length
        const cols = (aoa[0] ?? []).length
        if (opciones.modo === 'sistema') {
          const colsA = Math.max(0, cols - 1)
          mostrarError(
            `Este sistema es de ${filas}×${colsA}, pero ${fraseLimiteMensaje(opciones)} hasta ${opciones.maxDim}×${opciones.maxDim}.`,
          )
          return
        }
        mostrarError(
          `Esta matriz es de ${filas}×${cols}, pero el máximo permitido es ${opciones.maxDim}×${opciones.maxDim}.`,
        )
        return
      }
      mostrarError(numRes.error)
      return
    }

    const divRes = dividirAumentada(numRes.datos, opciones.modo, opciones.permitirRectangular)
    if (!divRes.ok) {
      mostrarError(divRes.error)
      return
    }

    const filas = divRes.a.length
    const columnas = divRes.a[0].length
    if (opciones.modo === 'sistema' && Math.max(filas, columnas) > opciones.maxDim) {
      mostrarError(
        `Este sistema es de ${filas}×${columnas}, pero ${fraseLimiteMensaje(opciones)} hasta ${opciones.maxDim}×${opciones.maxDim}.`,
      )
      return
    }

    limpiarError()
    opciones.track('linealalrl-import', { modo: opciones.modo, formato })
    opciones.alImportar(divRes.a, divRes.b)
  }

  let libroCargado: SpreadsheetBook | null = null
  let formatoActual = 'xlsx'

  sheetSelect.addEventListener('change', async () => {
    if (!libroCargado) return
    const sheetName = sheetSelect.value
    try {
      const maxFilas = opciones.maxDim
      const maxColumnas =
        opciones.modo === 'sistema' ? opciones.maxDim + 1 : opciones.maxDim
      const sheetAoa = libroCargado.importSheet(sheetName, maxFilas, maxColumnas)
      await procesarMatrizNumerica(sheetAoa, formatoActual)
    } catch (err) {
      mostrarError(err instanceof Error ? err.message : String(err))
    }
  })

  btnImport.addEventListener('click', () => {
    fileInput.value = ''
    fileInput.click()
  })

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0]
    if (!file) return

    limpiarError()
    sheetWrap.hidden = true
    sheetSelect.innerHTML = ''
    libroCargado = null
    fileNameSpan.textContent = file.name

    if (file.size === 0) {
      mostrarError(
        'El archivo está vacío. Selecciona un archivo que contenga datos numéricos.',
      )
      return
    }

    const lowerName = file.name.toLowerCase()
    const esCsv = lowerName.endsWith('.csv')
    const esXlsx = lowerName.endsWith('.xlsx')
    const esXls = lowerName.endsWith('.xls')
    const esOds = lowerName.endsWith('.ods')

    if (!esCsv && !esXlsx && !esXls && !esOds) {
      mostrarError(
        'Formato de archivo no reconocido. Usa archivos .xlsx, .xls, .ods o .csv.',
      )
      return
    }

    if (esCsv) {
      formatoActual = 'csv'
      try {
        const texto = await file.text()
        const parsed = parseCsv(texto)
        if (!parsed.ok) {
          mostrarError(parsed.error)
          return
        }
        await procesarMatrizNumerica(parsed.datos, 'csv')
      } catch (err) {
        mostrarError(err instanceof Error ? err.message : String(err))
      }
      return
    }

    // Hoja de cálculo (XLSX, XLS, ODS)
    formatoActual = esXlsx ? 'xlsx' : esXls ? 'xls' : 'ods'
    try {
      const maxFilas = opciones.maxDim
      const maxColumnas =
        opciones.modo === 'sistema' ? opciones.maxDim + 1 : opciones.maxDim
      const book = await loadSpreadsheet(file, maxFilas, undefined, maxColumnas)
      libroCargado = book

      if (book.sheetNames.length > 1) {
        sheetLabel.textContent = `El libro trae ${book.sheetNames.length} hojas: elige cuál importar`
        sheetSelect.innerHTML = book.sheetNames
          .map((name) => `<option value="${name}">${name}</option>`)
          .join('')
        sheetWrap.hidden = false
        const initialSheet = book.sheetNames[0]
        const sheetAoa = book.importSheet(initialSheet, maxFilas, maxColumnas)
        await procesarMatrizNumerica(sheetAoa, formatoActual)
      } else {
        sheetWrap.hidden = true
        const initialSheet = book.sheetNames[0]
        const sheetAoa = book.importSheet(initialSheet, maxFilas, maxColumnas)
        await procesarMatrizNumerica(sheetAoa, formatoActual)
      }
    } catch (err) {
      mostrarError(err instanceof Error ? err.message : String(err))
    }
  })

  return box
}
