// Prueba mínima (smoke test) del scaffold de LinealAlRL.
import { readFileSync } from 'node:fs'
import { resolveTheme } from 'rl-ui'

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

const html = readFileSync('index.html', 'utf8')
const titleMatch = html.match(/<title>([^<]+)<\/title>/)
const title = titleMatch ? titleMatch[1] : ''

check(
  'el título del documento es el nuevo título SEO v0.2.0',
  title === 'Álgebra lineal online: resolver sistemas de ecuaciones',
  `obtenido: "${title}"`,
)

const mainSrc = readFileSync('src/main.ts', 'utf8')
check(
  'el título visible h1 de la app sigue siendo LinealAlRL',
  mainSrc.includes('<h1>LinealAlRL</h1>'),
)
check(
  'index.html incluye el script de Umami',
  html.includes('https://analytics.reoxlab.com/script.js') &&
    html.includes('0bf0567e-1e8c-4977-a79e-0314f652956a'),
)

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as {
  name?: string
  license?: string
}
check('package.json tiene nombre linealalrl', pkg.name === 'linealalrl')
check('package.json declara GPL-3.0-or-later', pkg.license === 'GPL-3.0-or-later')

check('rl-ui resuelve tema system/dark correctamente', resolveTheme('system', true) === 'dark')
check('rl-ui resuelve tema system/light correctamente', resolveTheme('system', false) === 'light')

// Regresión R2-0: reglas CSS y controles de UI críticos
const styleCss = readFileSync('src/style.css', 'utf8')
check(
  'R2-0: style.css oculta .la-results-stack[hidden] (evita tarjetas vacías en Valores propios y Condicionamiento)',
  /\.la-results-stack\[hidden\]\s*\{[^}]*display:\s*none/.test(styleCss),
)
check(
  'R2-0 fix (H-03): style.css incluye salvaguarda global [hidden] { display: none !important; }',
  /(?:^|\n)\[hidden\]\s*\{[^}]*display:\s*none\s*!important/.test(styleCss),
)

const uiDirectSrc = readFileSync('src/uiDirect.ts', 'utf8')
check(
  'R2-0 fix (H-01): uiDirect marca resultado obsoleto dentro del listener change de methodSelect',
  /methodSelect\.addEventListener\(\s*'change'\s*,\s*\(\)\s*=>\s*\{[^}]*\n\s*markResultStale\s*\([^}]*\}\s*\)/.test(
    uiDirectSrc,
  ),
)

const uiIterSrc = readFileSync('src/uiIterative.ts', 'utf8')
check(
  'R2-0 fix (H-01): uiIterative llama markResultStale() en tolInput y maxIterInput y protege CG/Comparar con try/catch',
  /tolInput\.addEventListener\(\s*'input'\s*,\s*\(\)\s*=>\s*\{[^}]*\n\s*markResultStale\s*\(\s*\)[^}]*\}\s*\)/.test(
    uiIterSrc,
  ) &&
    /maxIterInput\.addEventListener\(\s*'input'\s*,\s*\(\)\s*=>\s*\{[^}]*\n\s*markResultStale\s*\(\s*\)[^}]*\}\s*\)/.test(
      uiIterSrc,
    ) &&
    /if\s*\(\s*method\s*===\s*'cg'\s*\)\s*\{\s*try\s*\{[\s\S]*?conjugateGradient\([\s\S]*?\}\s*catch\s*\([^)]*\)\s*\{[^}]*setResultError\s*\(/.test(
      uiIterSrc,
    ) &&
    /\/\/\s*Comparar todos[\s\S]*?try\s*\{[^}]*jacobi\([\s\S]*?\}\s*catch\s*\([^)]*\)\s*\{[^}]*setResultError\s*\(/.test(
      uiIterSrc,
    ),
)

const uiCondSrc = readFileSync('src/uiCondition.ts', 'utf8')
check(
  'R2-0 fix (H-01): uiCondition limpia lastComputed en matriz no cuadrada y valida !resultsAreStale en normSelect',
  /if\s*\(!isSquare\(a\)\)\s*\{(?:(?!\breturn\b)[\s\S])*\n\s*lastComputed\s*=\s*null(?:(?!\breturn\b)[\s\S])*\n\s*resultsAreStale\s*=\s*true/.test(
    uiCondSrc,
  ) &&
    /normSelect\.addEventListener\(\s*'change'\s*,\s*\(\)\s*=>\s*\{\s*\n\s*if\s*\([^)\n]*!resultsAreStale[^)\n]*\)\s*\{\s*\n\s*renderAllResults\s*\(\s*\)/.test(
      uiCondSrc,
    ),
)

const uiBaseSrc = readFileSync('src/ui.ts', 'utf8')
check(
  'R2-0 fix (H-02): todos los módulos de UI sanitizan errores con formatUiErrorMessage',
  uiBaseSrc.includes('export function formatUiErrorMessage') &&
    uiDirectSrc.includes('formatUiErrorMessage(') &&
    uiIterSrc.includes('formatUiErrorMessage(') &&
    uiCondSrc.includes('formatUiErrorMessage('),
)

// Regresión: pestaña registrada en main.ts y errores sanitizados en uiRegression.ts
const uiRegressionSrc = readFileSync('src/uiRegression.ts', 'utf8')
check(
  'uiRegression sanitiza errores con formatUiErrorMessage',
  uiRegressionSrc.includes('formatUiErrorMessage(err,'),
)
check(
  'uiRegression monta la importación con permitirRectangular: true y fraseLimite de regresión',
  uiRegressionSrc.includes('permitirRectangular: true') &&
    uiRegressionSrc.includes("fraseLimite: 'la regresión llega'"),
)
check(
  'uiRegression muestra un resumen en vez de volcar matrices grandes al campo de entrada',
  uiRegressionSrc.includes('resumenMatrizGrande(a)') &&
    uiRegressionSrc.includes('UMBRAL_RESUMEN_IMPORTACION'),
)
check(
  'main.ts registra la pestaña Regresión con sus atributos ARIA',
  mainSrc.includes('id="tab-regression"') &&
    mainSrc.includes('aria-controls="panel-regression"') &&
    mainSrc.includes('id="panel-regression"') &&
    mainSrc.includes('mountRegressionUI(panelRegression, track)'),
)
check(
  'el tagline menciona la pestaña Regresión',
  mainSrc.includes('matrices, sistemas, regresión, valores propios'),
)

if (failed > 0) process.exit(1)
console.log(`\nsmoke: ${passed} comprobaciones pasaron.`)
