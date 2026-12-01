# LinealAlRL

Álgebra lineal en el navegador: matrices con pasos, sistemas lineales directos e
iterativos, valores propios y condicionamiento. Hecho en Reox Lab.

- **Ruta:** `/herramientas/linealalrl/`
- **Versión:** 0.2.0
- **Stack:** TypeScript, Vite, KaTeX, SheetJS, rl-ui
- **Licencia:** GPL v3 (`GPL-3.0-or-later`)

## Características de la v0.2.0

- **Operaciones matriciales con pasos exactos:** determinante, matriz inversa, rango, transpuesta y eliminación Gauss-Jordan paso a paso con aritmética exacta de fracciones racionales (hasta 6×6 en la rejilla interactiva).
- **Sistemas de ecuaciones lineales directos:** resolución por Gauss con pivoteo parcial, factorización LU (Doolittle), Cholesky y factorización QR (Householder). Pasos exactos en fracciones para sistemas pequeños y cálculo numérico en float64 para sistemas grandes.
- **Sistemas de ecuaciones lineales iterativos:** métodos de Jacobi, Gauss-Seidel, SOR (con parámetro de relajación $\omega \in (0, 2)$) y Gradiente Conjugado para matrices simétricas y definidas positivas (SPD), con comparativa simultánea de iteraciones y residuos.
- **Importación de archivos:** importación directa de sistemas en formato matriz aumentada $[A|b]$ desde archivos Excel (`.xlsx`, `.xls`), OpenDocument (`.ods`) y texto (`.csv`), con detección automática de delimitador (coma o punto y coma) y separador decimal, previsualización de tabla y ejemplos listos para descargar.
- **Sistemas grandes con límites medidos empíricamente:**
  - El límite de 6×6 (`MAX_EXACT_DIM = 6`) aplica exclusivamente a la rejilla interactiva editable y al desglose de pasos algebraicos exactos en fracciones (`Rat`).
  - Los sistemas de mayores dimensiones se procesan en `float64` mediante pegado de texto o importación de archivos.
  - **Solucionadores directos:** límite general en la interfaz de hasta 500×500 (`MAX_DIRECT_NUM_DIM = 500`), con capacidades medidas por método de hasta 1000×1000 en Gauss, LU y Cholesky (`MAX_DIRECT_DIM_BY_METHOD`).
  - **Solucionadores iterativos:** límite general en la interfaz de hasta 1000×1000 (`MAX_ITER_NUM_DIM = 1000`), con capacidad de hasta 2000×2000 en Gradiente Conjugado (`MAX_ITER_DIM_BY_METHOD.cg = 2000`).
  - Mediciones de rendimiento documentadas y reproducibles en [`docs/medicion-limites-v0.2.md`](docs/medicion-limites-v0.2.md).
- **Valores y vectores propios:** cálculo iterativo mediante el algoritmo QR con desplazamientos de Wilkinson para matrices reales simétricas, y método de la potencia (con deflación de Wielandt) para valor y vector propio dominante.
- **Condicionamiento y estabilidad:** número de condición en normas $L_1$, $L_2$, $L_\infty$ y Frobenius, radio espectral $\rho(A)$, cota de perturbación relativa y generador de matrices de Hilbert mal condicionadas.
- **Manual integrado dentro de la app:** pestaña «Manual» dedicada con guía de uso, referencias matemáticas, descripción de formatos de entrada y descarga de archivos de prueba.
- **Privacidad y ejecución en cliente:** todos los cómputos se realizan localmente en el navegador, sin enviar datos a servidores externos.

## Desarrollo local

Requisitos: Node.js 20+.

```bash
npm install
npm run dev      # servidor local de desarrollo
npm test         # pruebas unitarias
npm run build    # verificación de tipos y paquete de producción en dist/
```

## Licencia

LinealAlRL es software libre bajo la licencia **GNU General Public License v3.0 o
posterior** (`GPL-3.0-or-later`). Consulta el archivo [LICENSE](LICENSE) para
más detalles.
