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

// Parser de texto CSV para matrices y sistemas aumentados [A | b].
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

export type CsvParseResult =
  | { ok: true; datos: string[][] }
  | { ok: false; error: string }

/**
 * Detecta el separador en la primera línea no vacía fuera de comillas:
 * 1. Punto y coma (;) si aparece.
 * 2. Tabulador (\t) si aparece.
 * 3. Coma (,) en cualquier otro caso.
 */
function detectDelimiter(texto: string): string {
  let inQuotes = false
  let lineOutsideQuotes = ''
  let lineFull = ''

  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i]

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < texto.length && texto[i + 1] === '"') {
          i++
          lineFull += '""'
        } else {
          inQuotes = false
          lineFull += '"'
        }
      } else {
        lineFull += ch
      }
    } else {
      if (ch === '"') {
        inQuotes = true
        lineFull += '"'
      } else if (ch === '\n' || ch === '\r') {
        if (lineFull.trim().length > 0) {
          return pickDelimiter(lineOutsideQuotes)
        }
        lineOutsideQuotes = ''
        lineFull = ''
        if (ch === '\r' && i + 1 < texto.length && texto[i + 1] === '\n') {
          i++
        }
      } else {
        lineFull += ch
        lineOutsideQuotes += ch
      }
    }
  }

  if (lineFull.trim().length > 0) {
    return pickDelimiter(lineOutsideQuotes)
  }

  return ','
}

function pickDelimiter(lineOutsideQuotes: string): string {
  if (lineOutsideQuotes.includes(';')) return ';'
  if (lineOutsideQuotes.includes('\t')) return '\t'
  return ','
}

/**
 * Parsea una cadena de texto en formato CSV a una matriz de cadenas (AoA).
 * Soporta separadores ';', '\t' o ',', campos entrecomillados con comillas
 * escapadas (""), saltos de línea dentro de campos entrecomillados (\r\n y \n)
 * y comas decimales (p. ej. "0,5" con separador ';' o tabulador).
 *
 * Rechaza con mensajes de error en español:
 * - Texto vacío.
 * - Filas con distinto número de columnas (indica el número de fila).
 * - Comillas sin cerrar.
 */
export function parseCsv(texto: string): CsvParseResult {
  if (!texto || texto.trim().length === 0) {
    return { ok: false, error: 'El archivo CSV está vacío.' }
  }

  const delim = detectDelimiter(texto)
  const rows: string[][] = []
  let curRow: string[] = []
  let curField = ''
  let inQuotes = false
  let quoteStartLine = 1
  let currentLine = 1
  let fieldHasQuotes = false

  let i = 0
  const len = texto.length

  while (i < len) {
    const ch = texto[i]

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < len && texto[i + 1] === '"') {
          curField += '"'
          i += 2
          continue
        }
        inQuotes = false
        i++
        // Consumir espacios en blanco tras la comilla de cierre antes del separador o salto
        while (i < len && texto[i] !== delim && texto[i] !== '\n' && texto[i] !== '\r') {
          if (texto[i] === ' ' || texto[i] === '\t') {
            i++
          } else {
            curField += texto[i]
            i++
          }
        }
        continue
      }

      curField += ch
      if (ch === '\n') {
        currentLine++
      }
      i++
      continue
    }

    // Fuera de comillas
    if (ch === '"') {
      if (curField.trim().length === 0) {
        curField = ''
      }
      inQuotes = true
      fieldHasQuotes = true
      quoteStartLine = currentLine
      i++
      continue
    }

    if (ch === delim) {
      curRow.push(fieldHasQuotes ? curField : curField.trim())
      curField = ''
      fieldHasQuotes = false
      i++
      continue
    }

    if (ch === '\r' || ch === '\n') {
      curRow.push(fieldHasQuotes ? curField : curField.trim())
      curField = ''
      fieldHasQuotes = false

      if (ch === '\r' && i + 1 < len && texto[i + 1] === '\n') {
        i++
      }
      currentLine++

      rows.push(curRow)
      curRow = []
      i++
      continue
    }

    curField += ch
    i++
  }

  if (inQuotes) {
    return {
      ok: false,
      error: `Comilla sin cerrar en la fila ${quoteStartLine}.`,
    }
  }

  if (curRow.length > 0 || curField.length > 0) {
    curRow.push(fieldHasQuotes ? curField : curField.trim())
    rows.push(curRow)
  }

  // Eliminar filas finales completamente vacías producidas por saltos de línea al final
  while (rows.length > 0) {
    const last = rows[rows.length - 1]
    if (last.length === 1 && last[0].trim() === '') {
      rows.pop()
    } else {
      break
    }
  }

  if (rows.length === 0) {
    return { ok: false, error: 'El archivo CSV está vacío.' }
  }

  const colsEsperadas = rows[0].length
  for (let r = 1; r < rows.length; r++) {
    if (rows[r].length !== colsEsperadas) {
      return {
        ok: false,
        error: `La fila ${r + 1} tiene ${rows[r].length} columnas, pero la fila 1 tiene ${colsEsperadas}.`,
      }
    }
  }

  return { ok: true, datos: rows }
}
