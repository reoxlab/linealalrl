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

// Importador de hojas de cálculo (XLSX, XLS, ODS) mediante SheetJS con import dinámico.
//
// Formato Ax = b:
// Cada fila del archivo trae los coeficientes de A y la ÚLTIMA columna es b.
// Para el módulo de matrices sin sistema, el archivo es la matriz tal cual.
// Para los solucionadores, la última columna siempre es b.
//
// Ejemplo (sistema 2×2, x = [2, 3]):
// 2 1 7
// 1 -1 -1
// (2x + y = 7; x − y = −1.)
//
// Sin fusiones de celdas:
// No se procesan fusiones de celdas (`!merges`): en matrices numéricas no se
// admiten celdas combinadas. Si la hoja trae celdas combinadas, el valor queda
// únicamente en la celda superior izquierda y el resto del rango combinado queda vacío ('').
//
// Límites de seguridad y robustez:
// Para proteger la memoria y el hilo principal del navegador frente a archivos
// desproporcionados o maliciosos, se aplican dos niveles de control que protegen
// el parseo y no solo la conversión posterior:
// 1. Límite de tamaño en bytes (`MAX_SPREADSHEET_BYTES`, 10 MB por omisión) y rechazo
//    explícito de archivos vacíos (0 bytes) antes de invocar `XLSX.read`.
// 2. Límite de dimensión de hoja (`DEFAULT_MAX_SPREADSHEET_DIM`, 2000 por omisión,
//    tomado del mayor de los máximos de `src/limits.ts`), inspeccionando el rango `!ref`
//    con `XLSX.utils.decode_range` antes de materializar filas con `XLSX.utils.sheet_to_json`.

import {
  MAX_DIRECT_DIM_BY_METHOD,
  MAX_ITER_DIM_BY_METHOD,
} from '../limits.ts'

/** Tope de tamaño en bytes por omisión para archivos de hoja de cálculo (10 MB). */
export const MAX_SPREADSHEET_BYTES = 10 * 1024 * 1024

/**
 * Dimensión máxima por omisión para hojas de cálculo, basada en el mayor
 * de los máximos de la aplicación en `src/limits.ts` (Gradiente Conjugado: 2000).
 */
export const DEFAULT_MAX_SPREADSHEET_DIM = Math.max(
  ...Object.values(MAX_DIRECT_DIM_BY_METHOD),
  ...Object.values(MAX_ITER_DIM_BY_METHOD),
)

export interface SpreadsheetBook {
  sheetNames: string[]
  importSheet(name: string, maxDim?: number, maxCols?: number): string[][]
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    const mb = bytes / (1024 * 1024)
    return `${mb % 1 === 0 ? mb.toFixed(0) : mb.toFixed(2)} MB`
  }
  if (bytes >= 1024) {
    const kb = bytes / 1024
    return `${kb % 1 === 0 ? kb.toFixed(0) : kb.toFixed(1)} KB`
  }
  return `${bytes} B`
}

function formatCell(val: unknown): string {
  if (val === null || val === undefined) {
    return ''
  }
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return ''
    const y = val.getUTCFullYear()
    const m = String(val.getUTCMonth() + 1).padStart(2, '0')
    const d = String(val.getUTCDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }
  if (typeof val === 'number') {
    return String(val)
  }
  if (typeof val === 'boolean') {
    return String(val)
  }
  return String(val)
}

/**
 * Carga un libro de cálculo (XLSX, XLS, ODS) a partir de un ArrayBuffer.
 * Utiliza import dinámico de SheetJS (`xlsx`) para mantener la biblioteca fuera
 * del bundle inicial de la aplicación.
 *
 * Valida el tamaño del buffer antes de parsear con SheetJS y rechaza archivos
 * vacíos (0 bytes) o que excedan el tope de bytes permitido.
 */
export async function loadSpreadsheetFromBuffer(
  buf: ArrayBuffer,
  _nombreArchivo = '',
  maxDim = DEFAULT_MAX_SPREADSHEET_DIM,
  maxBytes = MAX_SPREADSHEET_BYTES,
  maxColsParam?: number,
): Promise<SpreadsheetBook> {
  if (!buf || buf.byteLength === 0) {
    throw new Error('El archivo está vacío.')
  }

  if (buf.byteLength > maxBytes) {
    throw new Error(
      `El archivo es demasiado grande (${formatBytes(buf.byteLength)}). El tamaño máximo permitido es de ${formatBytes(maxBytes)}.`,
    )
  }

  const XLSX = await import('xlsx')

  let workbook: import('xlsx').WorkBook
  try {
    workbook = XLSX.read(buf, { type: 'array', cellDates: true })
  } catch (err) {
    throw new Error(
      `No se pudo leer el archivo de hoja de cálculo: ${err instanceof Error ? err.message : String(err)}`,
    )
  }

  const sheetNames = workbook.SheetNames ?? []
  if (sheetNames.length === 0) {
    throw new Error('El libro no tiene hojas.')
  }

  return {
    sheetNames,
    importSheet(name: string, maxDimOverride?: number, maxColsOverride?: number): string[][] {
      if (!sheetNames.includes(name) || !workbook.Sheets[name]) {
        throw new Error(`No existe la hoja «${name}».`)
      }
      const sheet = workbook.Sheets[name]
      const limit = maxDimOverride ?? maxDim
      const maxCols = maxColsOverride ?? maxColsParam ?? (limit + 1)

      if (sheet['!ref'] && typeof sheet['!ref'] === 'string') {
        try {
          const range = XLSX.utils.decode_range(sheet['!ref'])
          const rowCount = Math.max(0, range.e.r - range.s.r + 1)
          const colCount = Math.max(0, range.e.c - range.s.c + 1)
          if (rowCount > limit || colCount > maxCols) {
            throw new Error(
              `La hoja «${name}» supera el tamaño máximo permitido: tiene ${rowCount} filas y ${colCount} columnas (máximo permitido: ${limit} filas y ${maxCols} columnas).`,
            )
          }
        } catch (err) {
          if (
            err instanceof Error &&
            err.message.includes('supera el tamaño máximo')
          ) {
            throw err
          }
        }
      }

      const rawRows = XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        raw: true,
        defval: '',
      }) as unknown[][]

      return rawRows.map((row) =>
        Array.isArray(row) ? row.map(formatCell) : [],
      )
    },
  }
}

/**
 * Carga un libro de cálculo desde un objeto `File` del navegador.
 * Lee `file.arrayBuffer()` y delega en `loadSpreadsheetFromBuffer`.
 */
export async function loadSpreadsheet(
  file: File,
  maxDim = DEFAULT_MAX_SPREADSHEET_DIM,
  maxBytes = MAX_SPREADSHEET_BYTES,
  maxCols?: number,
): Promise<SpreadsheetBook> {
  const buf = await file.arrayBuffer()
  return loadSpreadsheetFromBuffer(buf, file.name, maxDim, maxBytes, maxCols)
}

/**
 * Importa directamente los datos de una hoja (por omisión la primera hoja)
 * desde un objeto `File`.
 */
export async function importSpreadsheet(
  file: File,
  sheetName?: string,
  maxDim = DEFAULT_MAX_SPREADSHEET_DIM,
  maxBytes = MAX_SPREADSHEET_BYTES,
  maxCols?: number,
): Promise<string[][]> {
  const book = await loadSpreadsheet(file, maxDim, maxBytes, maxCols)
  const targetSheet = sheetName ?? book.sheetNames[0]
  if (!targetSheet) {
    throw new Error('El libro no tiene hojas.')
  }
  return book.importSheet(targetSheet, maxDim, maxCols)
}
