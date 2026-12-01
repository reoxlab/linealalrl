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

import 'katex/dist/katex.min.css'
import './style.css'
import { createThemeController } from 'rl-ui'
import { renderSuggestBox } from 'rl-suggest'
import { mountMatrixUI } from './ui.ts'
import { mountDirectUI } from './uiDirect.ts'
import { mountRegressionUI } from './uiRegression.ts'
import { mountIterativeUI } from './uiIterative.ts'
import { mountEigenUI } from './uiEigen.ts'
import { mountConditionUI } from './uiCondition.ts'
import { mountManualUI } from './uiManual.ts'

interface LinealAlrlWindow extends Window {
  LINEALALRL_CONFIG?: { brandLink?: number }
  umami?: { track: (name: string, data?: Record<string, string>) => void }
}

export function track(eventName: string, data?: Record<string, string>): void {
  const w = window as LinealAlrlWindow
  try {
    w.umami?.track(eventName, data)
  } catch {
    // Umami no disponible en local o bloqueado: ignorar sin afectar la app.
  }
}

const app = document.querySelector<HTMLDivElement>('#app')
if (!app) throw new Error('Falta #app en index.html')

app.innerHTML = `
  <header class="la-header">
    <div class="la-header-inner">
      <div class="la-header-text">
        <a id="brand-link" class="la-brand" href="https://reoxlab.com" hidden>← Reox Lab</a>
        <h1>LinealAlRL</h1>
        <p class="la-tagline">Álgebra lineal en el navegador: matrices, sistemas, regresión, valores propios y condicionamiento</p>
      </div>
      <div class="la-header-controls">
        <button
          type="button"
          id="theme-toggle"
          class="la-theme-toggle"
          aria-label="Tema del sistema (ahora claro). Fijar modo claro"
          title="Tema del sistema (ahora claro). Fijar modo claro"
        >
          <span class="theme-icon theme-icon-system" aria-hidden="true">◐</span>
          <span class="theme-icon theme-icon-light" aria-hidden="true">☀&#xFE0E;</span>
          <span class="theme-icon theme-icon-dark" aria-hidden="true">☾</span>
        </button>
        <nav class="la-tabs" role="tablist" aria-label="Módulos de LinealAlRL">
          <button class="la-tab is-active" id="tab-matrix" role="tab" type="button" aria-selected="true" aria-controls="panel-matrix">Matrices y operaciones</button>
          <button class="la-tab" id="tab-direct" role="tab" type="button" aria-selected="false" aria-controls="panel-direct">Sistemas directos</button>
          <button class="la-tab" id="tab-regression" role="tab" type="button" aria-selected="false" aria-controls="panel-regression">Regresión</button>
          <button class="la-tab" id="tab-iterative" role="tab" type="button" aria-selected="false" aria-controls="panel-iterative">Sistemas iterativos</button>
          <button class="la-tab" id="tab-eigen" role="tab" type="button" aria-selected="false" aria-controls="panel-eigen">Valores propios</button>
          <button class="la-tab" id="tab-condition" role="tab" type="button" aria-selected="false" aria-controls="panel-condition">Condicionamiento</button>
          <button class="la-tab" id="tab-manual" role="tab" type="button" aria-selected="false" aria-controls="panel-manual">Manual</button>
        </nav>
      </div>
    </div>
  </header>

  <main class="la-main">
    <div id="panel-matrix" role="tabpanel" aria-labelledby="tab-matrix"></div>
    <div id="panel-direct" role="tabpanel" aria-labelledby="tab-direct" hidden></div>
    <div id="panel-regression" role="tabpanel" aria-labelledby="tab-regression" hidden></div>
    <div id="panel-iterative" role="tabpanel" aria-labelledby="tab-iterative" hidden></div>
    <div id="panel-eigen" role="tabpanel" aria-labelledby="tab-eigen" hidden></div>
    <div id="panel-condition" role="tabpanel" aria-labelledby="tab-condition" hidden></div>
    <div id="panel-manual" role="tabpanel" aria-labelledby="tab-manual" hidden></div>
  </main>

  <div class="linealalrl-suggest-wrap">
    <div id="suggest-box"></div>
  </div>

  <footer class="la-footer">
    LinealAlRL es software libre (GPL v3): puedes usarlo, estudiarlo, modificarlo y compartirlo.
    Todo se calcula localmente en tu navegador, sin enviar datos a ningún servidor.
  </footer>
`

const panelMatrix = app.querySelector<HTMLDivElement>('#panel-matrix')
const panelDirect = app.querySelector<HTMLDivElement>('#panel-direct')
const panelRegression = app.querySelector<HTMLDivElement>('#panel-regression')
const panelIterative = app.querySelector<HTMLDivElement>('#panel-iterative')
const panelEigen = app.querySelector<HTMLDivElement>('#panel-eigen')
const panelCondition = app.querySelector<HTMLDivElement>('#panel-condition')
const panelManual = app.querySelector<HTMLDivElement>('#panel-manual')
const tabMatrix = app.querySelector<HTMLButtonElement>('#tab-matrix')
const tabDirect = app.querySelector<HTMLButtonElement>('#tab-direct')
const tabRegression = app.querySelector<HTMLButtonElement>('#tab-regression')
const tabIterative = app.querySelector<HTMLButtonElement>('#tab-iterative')
const tabEigen = app.querySelector<HTMLButtonElement>('#tab-eigen')
const tabCondition = app.querySelector<HTMLButtonElement>('#tab-condition')
const tabManual = app.querySelector<HTMLButtonElement>('#tab-manual')
if (
  !panelMatrix ||
  !panelDirect ||
  !panelRegression ||
  !panelIterative ||
  !panelEigen ||
  !panelCondition ||
  !panelManual ||
  !tabMatrix ||
  !tabDirect ||
  !tabRegression ||
  !tabIterative ||
  !tabEigen ||
  !tabCondition ||
  !tabManual
) {
  throw new Error('Faltan pestañas o paneles en la interfaz')
}

mountMatrixUI(panelMatrix, track)
mountDirectUI(panelDirect, track)
mountRegressionUI(panelRegression, track)
mountIterativeUI(panelIterative, track)
mountEigenUI(panelEigen, track)
mountConditionUI(panelCondition, track)
mountManualUI(panelManual, track)

type TabId = 'matrix' | 'direct' | 'regression' | 'iterative' | 'eigen' | 'condition' | 'manual'

/** Activa la pestaña active, actualiza sus atributos y oculta los demás paneles. No devuelve datos. */
function selectTab(active: TabId): void {
  const isMatrix = active === 'matrix'
  const isDirect = active === 'direct'
  const isRegression = active === 'regression'
  const isIterative = active === 'iterative'
  const isEigen = active === 'eigen'
  const isCondition = active === 'condition'
  const isManual = active === 'manual'

  tabMatrix!.classList.toggle('is-active', isMatrix)
  tabDirect!.classList.toggle('is-active', isDirect)
  tabRegression!.classList.toggle('is-active', isRegression)
  tabIterative!.classList.toggle('is-active', isIterative)
  tabEigen!.classList.toggle('is-active', isEigen)
  tabCondition!.classList.toggle('is-active', isCondition)
  tabManual!.classList.toggle('is-active', isManual)

  tabMatrix!.setAttribute('aria-selected', isMatrix ? 'true' : 'false')
  tabDirect!.setAttribute('aria-selected', isDirect ? 'true' : 'false')
  tabRegression!.setAttribute('aria-selected', isRegression ? 'true' : 'false')
  tabIterative!.setAttribute('aria-selected', isIterative ? 'true' : 'false')
  tabEigen!.setAttribute('aria-selected', isEigen ? 'true' : 'false')
  tabCondition!.setAttribute('aria-selected', isCondition ? 'true' : 'false')
  tabManual!.setAttribute('aria-selected', isManual ? 'true' : 'false')

  panelMatrix!.hidden = !isMatrix
  panelDirect!.hidden = !isDirect
  panelRegression!.hidden = !isRegression
  panelIterative!.hidden = !isIterative
  panelEigen!.hidden = !isEigen
  panelCondition!.hidden = !isCondition
  panelManual!.hidden = !isManual

  if (isManual) {
    track('linealalrl-manual-view')
  }
}

tabMatrix.addEventListener('click', () => selectTab('matrix'))
tabDirect.addEventListener('click', () => selectTab('direct'))
/** Selecciona Regresión al pulsar su pestaña. No recibe ni devuelve datos. */
function seleccionarRegresion(): void {
  selectTab('regression')
}
tabRegression.addEventListener('click', seleccionarRegresion)
tabIterative.addEventListener('click', () => selectTab('iterative'))
tabEigen.addEventListener('click', () => selectTab('eigen'))
tabCondition.addEventListener('click', () => selectTab('condition'))
tabManual.addEventListener('click', () => selectTab('manual'))

const themeToggle = app.querySelector<HTMLButtonElement>('#theme-toggle')

createThemeController({
  storageKey: 'linealalrl-theme-v1',
  button: themeToggle,
})

const brandLink = document.querySelector<HTMLAnchorElement>('#brand-link')
if (brandLink && (window as LinealAlrlWindow).LINEALALRL_CONFIG?.brandLink === 1) {
  brandLink.hidden = false
}

const suggestBoxEl = document.querySelector<HTMLElement>('#suggest-box')
if (suggestBoxEl) {
  renderSuggestBox(suggestBoxEl, {
    toolName: 'LinealAlRL',
    onSend: () => track('linealalrl-suggest-send'),
  })
}
