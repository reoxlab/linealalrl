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
 * @fileoverview Pestaña Manual de LinealAlRL (Slice R2-4).
 *
 * Ofrece una guía amigable en español llano, sin jerga técnica innecesaria,
 * dirigida a estudiantes de álgebra lineal.
 */

import {
  describeLimits,
  MAX_DIRECT_NUM_DIM,
  MAX_ITER_DIM_BY_METHOD,
  MAX_ITER_NUM_DIM,
} from './limits.ts'
import type { TrackFn } from './ui.ts'

export interface ManualSection {
  id: string
  title: string
  contentHtml: string
}

/**
 * Devuelve la lista ordenada de secciones del manual en HTML estático puro.
 * No recibe parámetros. El HTML estático permite comprobar el contenido sin montar la interfaz.
 */
export function manualSections(): readonly ManualSection[] {
  return [
    {
      id: 'que-es',
      title: 'Qué es LinealAlRL',
      contentHtml: `
        <p class="la-manual-p">
          LinealAlRL es una herramienta web gratuita para aprender y resolver álgebra lineal directamente en tu navegador, sin registro y sin instalar programas.
        </p>
        <p class="la-manual-p">
          Puedes calcular operaciones de matrices con procedimiento detallado paso a paso, resolver sistemas de ecuaciones lineales por métodos directos e iterativos, y analizar valores propios y condicionamiento numérico de forma 100% privada y local.
        </p>
      `,
    },
    {
      id: 'formato-ab',
      title: 'El formato Ab',
      contentHtml: `
        <p class="la-manual-p">
          Un sistema de ecuaciones lineales se representa como <strong>Ax = b</strong>, donde <em>A</em> contiene los coeficientes de las incógnitas y <em>b</em> es la columna de resultados o términos independientes.
        </p>
        <p class="la-manual-p">
          En LinealAlRL, cada fila del archivo o del texto pegado representa una ecuación completa: trae los coeficientes de A y la <strong>ÚLTIMA columna</strong> es b.
        </p>
        <div class="la-import-example-card">
          <span class="la-import-example-title">Ejemplo 2×2 completo (solución x = [2, 3]):</span>
          <p class="la-hint">Representa el sistema <code>2x + y = 7</code> y <code>x - y = -1</code>:</p>
          <pre class="la-import-code">2   1   7\n1  -1  -1</pre>
        </div>
        <div class="la-import-example-card">
          <span class="la-import-example-title">Ejemplo 3×3 clásico (solución x = (2, 3, −1)):</span>
          <p class="la-hint">Representa <code>2x + y - z = 8</code>, <code>-3x - y + 2z = -11</code> y <code>-2x + y + 2z = -3</code>:</p>
          <pre class="la-import-code"> 2   1  -1    8\n-3  -1   2  -11\n-2   1   2   -3</pre>
        </div>
        <p class="la-manual-p"><strong>Cómo preparar tu archivo en Excel o LibreOffice:</strong></p>
        <ul class="la-manual-list">
          <li><strong>Una sola hoja de números:</strong> escribe únicamente los coeficientes en celdas individuales, sin títulos, nombres de variables («x», «y») ni encabezados de columna.</li>
          <li><strong>Solo números:</strong> usa números enteros, decimales o negativos. Si una incógnita no aparece en una ecuación, escribe un <code>0</code> en su celda; no la dejes vacía.</li>
          <li><strong>Primera hoja si hay varias:</strong> la app carga la primera hoja por omisión. Si tu archivo contiene varias hojas, aparecerá un menú desplegable para que elijas cuál importar.</li>
        </ul>
      `,
    },
    {
      id: 'paso-a-paso',
      title: 'Cómo resolver un sistema, paso a paso',
      contentHtml: `
        <ol class="la-manual-list">
          <li><strong>1. Elige el tipo de método:</strong> ve a la pestaña <em>Sistemas directos</em> si buscas soluciones exactas con pasos (Gauss, LU, Cholesky, QR), o a <em>Sistemas iterativos</em> si tienes matrices grandes y quieres aproximarte poco a poco (Jacobi, Gauss-Seidel, SOR, gradiente conjugado).</li>
          <li><strong>2. Ingresa la matriz:</strong> puedes escribir los números en la rejilla interactiva, pegarlos en el área de texto o pulsar el botón <em>Importar archivo</em> para cargar una hoja (.xlsx, .xls, .ods) o archivo .csv.</li>
          <li><strong>3. Pulsa el botón de la operación que quieres (Resolver, Determinante, Inversa…):</strong> la app procesará los cálculos en tu equipo en fracciones de segundo.</li>
          <li><strong>4. Lee los resultados:</strong> obtendrás el vector solución, el residuo (que indica cuánto se equivoca la solución al comprobarla) y, en sistemas de hasta 6×6, el procedimiento completo paso a paso con intercambio de filas (pivoteo).</li>
        </ol>
      `,
    },
    {
      id: 'que-metodo-elijo',
      title: 'Qué método elijo',
      contentHtml: `
        <div class="la-table-wrap">
          <table class="la-table">
            <thead>
              <tr>
                <th>Método</th>
                <th>Cuándo conviene usarlo</th>
                <th>Explicación en palabras llanas</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Gauss</strong></td>
                <td>Casi cualquier sistema cuadrado</td>
                <td>El método tradicional de álgebra. Realiza intercambio de filas cuando hace falta y sirve para casi todo.</td>
              </tr>
              <tr>
                <td><strong>LU</strong></td>
                <td>Varios sistemas con la misma A</td>
                <td>Separa la matriz en dos triangulares (L y U). Es perfecto si resuelves muchas veces cambiando solo el vector b.</td>
              </tr>
              <tr>
                <td><strong>Cholesky</strong></td>
                <td>Matrices simétricas y definidas positivas</td>
                <td>El doble de rápido que Gauss, pero solo si la matriz es simétrica y definida positiva (si no lo es, la app te avisa).</td>
              </tr>
              <tr>
                <td><strong>QR</strong></td>
                <td>Números difíciles o mal condicionados</td>
                <td>El más estable numéricamente cuando los coeficientes varían mucho en tamaño o están al borde de perder precisión.</td>
              </tr>
              <tr>
                <td><strong>Jacobi, Gauss-Seidel y SOR</strong></td>
                <td>Sistemas grandes y con muchos ceros</td>
                <td>No alteran la matriz original; parten de un vector inicial y se acercan a la solución paso a paso.</td>
              </tr>
              <tr>
                <td><strong>Gradiente conjugado</strong></td>
                <td>Sistemas grandes simétricos definidos positivos</td>
                <td>El método ideal para matrices simétricas y definidas positivas de gran escala; converge rápidamente hacia la solución.</td>
              </tr>
            </tbody>
          </table>
        </div>
      `,
    },
    {
      id: 'regresion',
      title: 'Regresión',
      contentHtml: `
        <p class="la-manual-p">
          Por mínimos cuadrados se obtiene el vector de coeficientes x que minimiza ‖b − Ax‖₂, donde A contiene los coeficientes de las ecuaciones y b contiene sus términos independientes. Se usa la factorización QR de Householder y se requieren al menos tantas ecuaciones como incógnitas, con columnas linealmente independientes.
        </p>
        <p class="la-manual-p">
          En la pestaña <em>Regresión</em>, pega o importa la matriz aumentada con b en la última columna y pulsa <em>Calcular mínimos cuadrados</em>. Si el sistema es compatible, el residuo r = b − Ax es cero en aritmética exacta.
        </p>
        <p class="la-manual-p">
          El botón <em>Ejemplo 3×2</em> carga los puntos (0, 1), (1, 4) y (2, 4). La recta ajustada tiene ordenada al origen 3/2 y pendiente 3/2, con norma del residuo √(3/2).
        </p>
      `,
    },
    {
      id: 'sistemas-grandes',
      title: 'Sistemas grandes',
      contentHtml: `
        <p class="la-hint la-limits-desc">${describeLimits()}</p>
        <p class="la-manual-p">
          Para que tu navegador funcione con fluidez, los sistemas de más de 6×6 se calculan en punto flotante (números decimales de 64 bits), sin fracciones exactas ni desarrollo paso a paso.
        </p>
        <p class="la-manual-p">
          En sistemas de cientos de filas (hasta ${MAX_DIRECT_NUM_DIM} en directos y ${MAX_ITER_NUM_DIM} en iterativos, CG hasta ${MAX_ITER_DIM_BY_METHOD.cg}), el cálculo tarda apenas unos segundos en ejecutarse localmente.
        </p>
        <p class="la-manual-p">
          El botón de prueba de 50×50 genera una matriz simétrica y definida positiva (SPD) bien condicionada (A = MᵀM + n·I), no diagonal dominante, diseñada para comprobar la velocidad y estabilidad de los solucionadores.
        </p>
      `,
    },
    {
      id: 'valores-propios-condicionamiento',
      title: 'Valores propios y condicionamiento',
      contentHtml: `
        <p class="la-manual-p"><strong>Valores propios:</strong></p>
        <p class="la-manual-p">
          Un valor propio es un número que indica cuánto se estira o comprime un vector especial (vector propio) al multiplicarlo por la matriz.<br>
          Sirve para estudiar la estabilidad de sistemas físicos, vibraciones, frecuencias naturales y crecimiento poblacional.<br>
          Úsalo cuando necesites diagonalizar una matriz, calcular potencias de matrices o analizar el comportamiento a largo plazo.
        </p>
        <p class="la-manual-p"><strong>Condicionamiento:</strong></p>
        <p class="la-manual-p">
          El número de condición mide qué tan sensible es la solución de un sistema ante pequeños errores o redondeos en los datos de entrada.<br>
          Un valor cercano a 1 indica una matriz confiable, mientras que valores muy altos advierten que la solución puede perder dígitos de precisión.<br>
          Úsalo para verificar si tus resultados numéricos son estables antes de tomar decisiones basadas en ellos.
        </p>
      `,
    },
    {
      id: 'errores-frecuentes',
      title: 'Errores frecuentes',
      contentHtml: `
        <ul class="la-manual-list">
          <li><strong>Matriz singular («no tiene solución única»):</strong> significa que las ecuaciones están repetidas o que una es combinación de las demás. Revisa que ninguna fila sea múltiplo de otra.</li>
          <li><strong>Sistema no cuadrado:</strong> ocurre si hay distinta cantidad de ecuaciones que de incógnitas. Los solucionadores directos e iterativos requieren matrices cuadradas. Si tu sistema es rectangular, usa RREF (forma escalonada reducida) en la pestaña «Matrices y operaciones». Si tiene más ecuaciones que incógnitas, la pestaña «Regresión» lo ajusta por mínimos cuadrados.</li>
          <li><strong>Archivo con texto donde van números:</strong> borra letras, palabras («x», «Total») o símbolos que hayan quedado en el archivo. Deja únicamente cifras numéricas.</li>
          <li><strong>Celda vacía:</strong> si una celda no tiene valor, la app no puede adivinarla. Si el coeficiente es cero, escribe explícitamente <code>0</code>.</li>
          <li><strong>Hoja equivocada:</strong> si tu archivo de Excel tiene varias hojas de cálculo, usa el menú desplegable que aparece sobre la caja de importación para seleccionar la hoja con los datos.</li>
          <li><strong>«El sistema es mayor que el máximo»:</strong> si tu sistema supera el límite de un método, puedes reducir el tamaño del problema o probar con métodos iterativos, que admiten dimensiones más grandes.</li>
        </ul>
      `,
    },
    {
      id: 'archivos-ejemplo',
      title: 'Archivos de ejemplo',
      contentHtml: `
        <p class="la-manual-p">
          Descarga estos archivos de prueba preparados en el formato exacto que espera LinealAlRL:
        </p>
        <div class="la-manual-links-grid">
          <a class="la-manual-link-card" href="./ejemplos/sistema-2x2.csv" download="sistema-2x2.csv">
            <span class="la-manual-link-title">📥 sistema-2x2.csv</span>
            <span class="la-manual-link-desc">Sistema lineal 2×2 en formato [A | b]. Solución: x = [2, 3].</span>
          </a>
          <a class="la-manual-link-card" href="./ejemplos/sistema-3x3.csv" download="sistema-3x3.csv">
            <span class="la-manual-link-title">📥 sistema-3x3.csv</span>
            <span class="la-manual-link-desc">Sistema 3×3 clásico en formato [A | b]. Solución: x = (2, 3, −1).</span>
          </a>
          <a class="la-manual-link-card" href="./ejemplos/sistema-3x3.xlsx" download="sistema-3x3.xlsx">
            <span class="la-manual-link-title">📥 sistema-3x3.xlsx</span>
            <span class="la-manual-link-desc">Mismo sistema 3×3 en formato Excel XLSX listo para abrir y probar.</span>
          </a>
          <a class="la-manual-link-card" href="./ejemplos/matriz-3x3.csv" download="matriz-3x3.csv">
            <span class="la-manual-link-title">📥 matriz-3x3.csv</span>
            <span class="la-manual-link-desc">Matriz cuadrada 3×3 invertible para el módulo de operaciones de matrices.</span>
          </a>
        </div>
      `,
    },
  ]
}

/**
 * Genera el marcado HTML completo para el panel del manual.
 */
export function getManualHtml(): string {
  const sections = manualSections()
  const sectionsHtml = sections
    .map(
      (sec) => `
        <section class="la-manual-section" id="manual-${sec.id}">
          <h3 class="la-manual-title">${sec.title}</h3>
          ${sec.contentHtml}
        </section>
      `,
    )
    .join('')

  return `
    <div class="la-workspace">
      <div class="la-panel">
        <div class="la-panel-head">
          <div>
            <h2 class="la-panel-title">Manual de LinealAlRL</h2>
            <p class="la-tab-help">Guía rápida de uso, explicación del formato Ab, métodos y solución de problemas</p>
          </div>
        </div>
        <div class="la-panel-body">
          <div class="la-manual-wrap">
            ${sectionsHtml}
          </div>
        </div>
      </div>
    </div>
  `
}

/**
 * Monta la interfaz de la pestaña «Manual» dentro del contenedor provisto.
 */
export function mountManualUI(container: HTMLElement, _track: TrackFn): void {
  container.innerHTML = getManualHtml()
}
