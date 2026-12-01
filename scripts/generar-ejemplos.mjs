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

/**
 * @fileoverview Script para generar los archivos de ejemplo de LinealAlRL (Slice R2-4).
 *
 * Genera en public/ejemplos/:
 * 1. sistema-2x2.csv: Sistema 2×2 en formato [A | b] (2x + y = 7; x − y = −1), solución x = [2, 3].
 * 2. sistema-3x3.csv: Sistema 3×3 clásico en formato [A | b], solución x = [2, 3, -1].
 * 3. sistema-3x3.xlsx: El mismo sistema 3×3 en formato Excel XLSX, generado mediante SheetJS (xlsx).
 * 4. matriz-3x3.csv: Matriz 3×3 invertible (det = -15) para el modo de operaciones de matrices.
 *
 * Uso:
 *   node scripts/generar-ejemplos.mjs
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import XLSX from 'xlsx'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const outDir = path.resolve(__dirname, '../public/ejemplos')

fs.mkdirSync(outDir, { recursive: true })

// 1. sistema-2x2.csv
// 2x + y = 7
// x - y = -1
// Solución: x = 2, y = 3
const csv2x2 = '2,1,7\n1,-1,-1\n'
fs.writeFileSync(path.join(outDir, 'sistema-2x2.csv'), csv2x2, 'utf8')

// 2. sistema-3x3.csv
// 2x + y - z = 8
// -3x - y + 2z = -11
// -2x + y + 2z = -3
// Solución: x = 2, y = 3, z = -1
const csv3x3 = '2,1,-1,8\n-3,-1,2,-11\n-2,1,2,-3\n'
fs.writeFileSync(path.join(outDir, 'sistema-3x3.csv'), csv3x3, 'utf8')

// 3. sistema-3x3.xlsx (generado con SheetJS)
const aoa3x3 = [
  [2, 1, -1, 8],
  [-3, -1, 2, -11],
  [-2, 1, 2, -3],
]
const wb = XLSX.utils.book_new()
const ws = XLSX.utils.aoa_to_sheet(aoa3x3)
XLSX.utils.book_append_sheet(wb, ws, 'Sistema')
const xlsxPath = path.join(outDir, 'sistema-3x3.xlsx')
XLSX.writeFile(wb, xlsxPath)

// 4. matriz-3x3.csv (modo matriz, det = -15)
const csvMatriz3x3 = '2,-1,0\n1,3,2\n4,0,-1\n'
fs.writeFileSync(path.join(outDir, 'matriz-3x3.csv'), csvMatriz3x3, 'utf8')

console.log('Archivos de ejemplo generados exitosamente en public/ejemplos/:')
console.log(' - sistema-2x2.csv')
console.log(' - sistema-3x3.csv')
console.log(' - sistema-3x3.xlsx')
console.log(' - matriz-3x3.csv')
