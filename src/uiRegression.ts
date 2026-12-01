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

import { MAX_DIRECT_NUM_DIM } from './limits.ts'
import { parsePastedAugmented } from './paste.ts'
import type { Rat } from './rational.ts'
import { minimosCuadrados } from './regression.ts'
import { formatUiErrorMessage, type TrackFn } from './ui.ts'
import { mountImportBox, resumenMatrizGrande } from './uiImport.ts'

const EJEMPLO = '1 0 | 1\n1 1 | 4\n1 2 | 4'

/** Dimensión mayor a partir de la cual la importación muestra un resumen en vez de volcar la matriz completa en el campo de entrada. */
const UMBRAL_RESUMEN_IMPORTACION = 20

/**
 * Monta en app los controles para pegar, importar y resolver [A | b].
 * Usa track para registrar la importación y los cálculos exitosos. No devuelve datos.
 */
export function mountRegressionUI(app: HTMLElement, track: TrackFn): void {
  app.innerHTML = `
    <div class="la-workspace">
      <section class="la-panel">
        <div class="la-panel-head">
          <div>
            <h2 class="la-panel-title">Regresión</h2>
            <p class="la-tab-help">Por mínimos cuadrados se obtiene el vector x que minimiza la norma euclídea de r = b − Ax. Si el sistema es compatible, el residuo es cero en aritmética exacta.</p>
          </div>
        </div>
        <div class="la-panel-body la-results-stack">
          <div class="la-paste-box">
            <label class="la-field-label" for="regression-paste">Matriz aumentada [A | b]</label>
            <p class="la-hint" id="regression-hint">Pega una ecuación por fila con b en la última columna. Se admiten hasta ${MAX_DIRECT_NUM_DIM} filas y ${MAX_DIRECT_NUM_DIM} columnas de A.</p>
            <textarea id="regression-paste" class="la-textarea" rows="4" spellcheck="false" aria-describedby="regression-hint"></textarea>
            <div class="la-paste-actions">
              <button class="la-btn la-btn--sm" id="regression-example" type="button">Ejemplo 3×2</button>
              <button class="la-btn la-btn--primary" id="regression-solve" type="button">Calcular mínimos cuadrados</button>
            </div>
          </div>
          <div id="regression-import"></div>
          <div class="la-error-banner" id="regression-error" role="alert" hidden></div>
        </div>
      </section>
      <section class="la-panel">
        <div class="la-panel-head">
          <h2 class="la-panel-title">Resultado</h2>
        </div>
        <div class="la-panel-body la-results-stack" aria-live="polite">
          <pre class="la-import-code" id="regression-result" hidden></pre>
        </div>
      </section>
    </div>
  `

  const entrada = app.querySelector<HTMLTextAreaElement>('#regression-paste')!
  const error = app.querySelector<HTMLElement>('#regression-error')!
  const resultado = app.querySelector<HTMLElement>('#regression-result')!
  let sistemaImportado: { texto: string; a: number[][]; b: number[] } | undefined

  /** Oculta el resultado y el error anteriores. No recibe parámetros ni devuelve datos. */
  function limpiarSalida(): void {
    error.hidden = true
    resultado.hidden = true
  }

  /** Carga el ejemplo 3×2 incompatible en el campo de entrada. No recibe ni devuelve datos. */
  function cargarEjemplo(): void {
    sistemaImportado = undefined
    entrada.readOnly = false
    entrada.value = EJEMPLO
    limpiarSalida()
  }

  /** Muestra mensaje en el panel y oculta el resultado anterior. No devuelve datos. */
  function mostrarError(mensaje: string): void {
    resultado.hidden = true
    error.textContent = mensaje
    error.hidden = false
  }

  /**
   * Carga los coeficientes a y términos b del archivo en el campo de entrada.
   * Conserva sus valores numéricos mientras el texto coincida. No devuelve datos.
   */
  function cargarImportacion(a: number[][], b?: number[]): void {
    if (!b) {
      mostrarError('Falta la última columna de términos independientes b.')
      return
    }
    const dimensionMayor = Math.max(a.length, a[0]?.length ?? 0)
    if (dimensionMayor > UMBRAL_RESUMEN_IMPORTACION) {
      // Matriz grande: no volcar cientos de miles de números en el campo de
      // entrada; se muestra un resumen no editable y se conservan los valores
      // completos para el cálculo mientras el texto no cambie.
      entrada.value = `${resumenMatrizGrande(a)}\n\nSistema importado de archivo (${a.length}×${a[0]?.length ?? 0}); el cálculo usa los valores completos.`
      entrada.readOnly = true
    } else {
      const filas: string[] = []
      for (let i = 0; i < a.length; i++) filas.push(`${a[i].join(' ')} | ${b[i]}`)
      entrada.value = filas.join('\n')
      entrada.readOnly = false
    }
    sistemaImportado = { texto: entrada.value, a, b }
    limpiarSalida()
  }

  /** Convierte un racional v del pegado a un número de punto flotante. */
  function aNumero(v: Rat): number {
    return v.toNumber()
  }

  /** Convierte la fila racional del pegado a un arreglo de coeficientes numéricos. */
  function filaNumerica(fila: Rat[]): number[] {
    return fila.map(aNumero)
  }

  /** Formatea las entradas de vector con hasta ocho cifras significativas. Devuelve texto. */
  function mostrarVector(vector: number[]): string {
    const valores: string[] = []
    for (const valor of vector) valores.push(String(Number(valor.toPrecision(8))))
    return `[${valores.join(', ')}]`
  }

  /** Resuelve la entrada actual y presenta el ajuste o el error. No recibe ni devuelve datos. */
  function calcular(): void {
    limpiarSalida()
    try {
      let sistema = sistemaImportado
      if (sistema?.texto !== entrada.value) {
        const parsed = parsePastedAugmented(entrada.value, MAX_DIRECT_NUM_DIM, MAX_DIRECT_NUM_DIM)
        if (!parsed.ok) throw new Error(parsed.error)
        sistema = { texto: entrada.value, a: parsed.a.map(filaNumerica), b: parsed.vector.map(aNumero) }
      }
      const { x, residuo, normaResiduo } = minimosCuadrados(sistema.a, sistema.b)
      resultado.textContent = `Solución x ≈ ${mostrarVector(x)}\nResiduo r = b − Ax ≈ ${mostrarVector(residuo)}\nNorma ‖r‖₂ ≈ ${Number(normaResiduo.toPrecision(8))}`
      resultado.hidden = false
      track('linealalrl-regression-solve')
    } catch (err) {
      mostrarError(formatUiErrorMessage(err, 'No se pudo calcular el ajuste.'))
    }
  }

  app.querySelector('#regression-import')!.appendChild(mountImportBox({
    modo: 'sistema',
    maxDim: MAX_DIRECT_NUM_DIM,
    permitirRectangular: true,
    fraseLimite: 'la regresión llega',
    alImportar: cargarImportacion,
    // El importador muestra su propio aviso. Se limpia la salida del cálculo sin duplicar ese aviso.
    alError: limpiarSalida,
    track,
  }))
  app.querySelector('#regression-example')!.addEventListener('click', cargarEjemplo)
  app.querySelector('#regression-solve')!.addEventListener('click', calcular)
  entrada.addEventListener('input', () => {
    // Al editar a mano se descarta el sistema importado y se libera su retención.
    sistemaImportado = undefined
    limpiarSalida()
  })
  cargarEjemplo()
}
