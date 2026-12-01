# Medición de límites máximos para sistemas grandes (LinealAlRL v0.2)

Este documento registra la medición empírica realizada para fijar las constantes `MAX_DIRECT_NUM_DIM`, `MAX_DIRECT_DIM_BY_METHOD`, `MAX_ITER_NUM_DIM` y `MAX_ITER_DIM_BY_METHOD` en [`src/limits.ts`](../src/limits.ts).

## Entorno y metodología

- **Fecha**: 2026-11-25 (actualizado con el fix de sesgo JIT y CG sin verificación Cholesky previa)
- **Entorno**: Node.js `v22.23.5` en Magi (`Linux 7.0.0-44-generic x86_64`, Intel Core i7-7700 @ 3.60 GHz, 8 hilos)
- **Script reproducible**: `node scripts/bench-large.mjs`
- **Semilla fija**: `SEED = 20261125` (PRNG determinista Mulberry32)
- **Sistema de prueba**: matriz SPD bien condicionada $A = M^\top M + n I$ con entradas de $M$ uniformes en $[-1, 1]$, solución conocida $x^* = [1, \dots, 1]^\top$ y $b = A x^*$.
- **Calentamiento JIT**: 5 ejecuciones previas con $n = 50$ en todos los métodos para forzar la compilación optimizada en V8 (TurboFan / Maglev) antes de registrar métricas.
- **Repeticiones**:
  - En tamaños pequeños ($n \le 100$): 5 corridas por método descartando la primera corrida (fría) y reportando la **mediana** de las 4 corridas calientes.
  - En tamaños grandes ($n \ge 200$): 3 corridas por método (1 corrida de corte si excede 10 000 ms para no eternizar la medición), reportando la **mediana** del tiempo y del residuo relativo $\|Ax - b\|_2 / \max(\|b\|_2, 10^{-300})$.
- **Parámetros iterativos**: $x_0 = 0$, tolerancia `tol = 1e-8`, `maxIter = 10000`. Gradiente Conjugado evaluado con `skipSpdCheck: true` (detección dinámica de pérdida de definitud positiva si $p^\top A p \le 0$).

## Criterio de aceptación

- **Solucionadores directos (`gaussSolveNum`, `luSolveNum`, `choleskySolveNum`, `qrSolveNum`)**:
  - Mediana del tiempo `< 2000 ms`, **y**
  - Residuo relativo `< 1e-6`.
- **Solucionadores iterativos (`jacobi`, `conjugateGradient`)**:
  - Mediana del tiempo `< 2000 ms`, **y**
  - Residuo relativo `< 1e-8`, **y**
  - Convergencia antes de `maxIter = 10000`.
- **Tope de exploración**: `n = 2000`. Un tamaño se considera válido para la constante global de familia cuando **todos** los métodos evaluados de esa familia cumplen el criterio.

## Resultados — Solucionadores directos (float64)

| n | Método | Tiempo mediano (ms) | Residuo relativo | Válido |
|---:|---|---:|---:|:---:|
| 10 | Gauss | 0.007 | 2.26e-16 | Sí |
| 10 | LU | 0.008 | 2.26e-16 | Sí |
| 10 | Cholesky | 0.033 | 2.71e-16 | Sí |
| 10 | QR | 0.228 | 3.37e-16 | Sí |
| 50 | Gauss | 0.108 | 4.33e-16 | Sí |
| 50 | LU | 0.098 | 4.33e-16 | Sí |
| 50 | Cholesky | 0.351 | 5.48e-16 | Sí |
| 50 | QR | 2.806 | 1.00e-15 | Sí |
| 100 | Gauss | 1.075 | 6.58e-16 | Sí |
| 100 | LU | 0.717 | 6.58e-16 | Sí |
| 100 | Cholesky | 1.475 | 5.81e-16 | Sí |
| 100 | QR | 12.0 | 1.30e-15 | Sí |
| 200 | Gauss | 5.558 | 8.71e-16 | Sí |
| 200 | LU | 5.137 | 8.71e-16 | Sí |
| 200 | Cholesky | 4.981 | 7.41e-16 | Sí |
| 200 | QR | 87.6 | 2.07e-15 | Sí |
| 500 | Gauss | 72.4 | 1.41e-15 | Sí |
| 500 | LU | 80.9 | 1.41e-15 | Sí |
| 500 | Cholesky | 55.3 | 1.24e-15 | Sí |
| 500 | QR | 1476.0 | 2.76e-15 | Sí |
| 1000 | Gauss | 687.9 | 2.02e-15 | Sí |
| 1000 | LU | 649.2 | 2.02e-15 | Sí |
| 1000 | Cholesky | 341.6 | 1.82e-15 | Sí |
| 1000 | QR | 15065.8 | 3.85e-15 | No (corte por tiempo) |
| 2000 | Gauss | 5154.9 | 2.82e-15 | No (corte por tiempo) |
| 2000 | LU | 5081.6 | 2.82e-15 | No (corte por tiempo) |
| 2000 | Cholesky | 2508.3 | 2.43e-15 | No (corte por tiempo) |

- **Máximo por método**: Gauss `1000`, LU `1000`, Cholesky `1000`, QR `500`.
- **Máximo común para solucionadores directos (`MAX_DIRECT_NUM_DIM`)**: **`500`**.
  - En `n = 500`, los cuatro solucionadores directos cumplen holgadamente en precisión ($\sim 10^{-15} \ll 10^{-6}$) y en tiempo (`55.3 ms` a `1476.0 ms < 2000 ms`).
  - En `n = 1000`, `qrSolveNum` (que reutiliza `qrHouseholderNum` de `src/direct.ts`, incluyendo acumulación completa de $Q$ y verificación $Q \cdot R$) toma `15065.8 ms` (> 2000 ms), fijando el corte común en `500`.
  - En `n = 2000`, todos los directos superan los `2000 ms` (incluso Cholesky tarda `2508.3 ms`).

## Resultados — Solucionadores iterativos (float64)

| n | Método | Tiempo mediano (ms) | Iteraciones | Residuo relativo | Convergió | Válido |
|---:|---|---:|---:|---:|:---:|:---:|
| 50 | Jacobi | 1.038 | 80 | 1.90e-11 | Sí | Sí |
| 50 | CG | 0.119 | 15 | 9.15e-12 | Sí | Sí |
| 100 | Jacobi | 3.073 | 59 | 5.16e-12 | Sí | Sí |
| 100 | CG | 0.522 | 16 | 4.29e-12 | Sí | Sí |
| 200 | Jacobi | 15.3 | 79 | 1.89e-12 | Sí | Sí |
| 200 | CG | 2.170 | 17 | 1.84e-12 | Sí | Sí |
| 500 | Jacobi | 129.6 | 83 | 4.89e-13 | Sí | Sí |
| 500 | CG | 18.1 | 18 | 5.35e-13 | Sí | Sí |
| 1000 | Jacobi | 457.5 | 88 | 1.85e-13 | Sí | Sí |
| 1000 | CG | 69.1 | 19 | 1.30e-13 | Sí | Sí |
| 2000 | Jacobi | 1962.1 / 2026.5* | 95 | 6.47e-14 | Sí | Inestable (Sí corr. 1 / No corr. 2) |
| 2000 | CG | 278.4 / 288.0 | 20 | 3.54e-14 | Sí | Sí |

> \* **Nota sobre las dos corridas en $n = 2000$ iterativos**:
> - **Corrida 1**: Jacobi registró $1962.1\text{ ms}$ (válido por poco, margen de $37.9\text{ ms}$ respecto al umbral de $2000\text{ ms}$); CG registró $278.4\text{ ms}$ (válido).
> - **Corrida 2** (`/tmp/linealalrl-bench-R2-1-fix-run2.log`): Jacobi registró $2026.5\text{ ms}$ (**no válido**, supera el corte de $2000\text{ ms}$); CG registró $288.0\text{ ms}$ (válido).
> - **Conclusión**: Jacobi bordea el umbral de corte y oscila entre corridas por variabilidad del sistema y carga de CPU, lo que lo vuelve inestable para garantizar $< 2000\text{ ms}$ de forma confiable. Por el contrario, Gradiente Conjugado (`skipSpdCheck: true`) alcanza $n = 2000$ de forma completamente holgada ($278\text{--}288\text{ ms}$ en 20 iteraciones). Por consiguiente, el máximo común a toda la familia iterativa se mantiene en **$1000$**, mientras que el límite específico por método expone que CG llega hasta $2000$.

- **Máximo iterativo por método (`MAX_ITER_DIM_BY_METHOD`)**: Jacobi `1000`, Gradiente Conjugado (CG con `skipSpdCheck: true`) `2000`.
- **Máximo común para solucionadores iterativos (`MAX_ITER_NUM_DIM`)**: **`1000`**.
  - En $n = 1000$, ambos métodos pasan holgadamente (Jacobi $\sim 440\text{--}458\text{ ms}$, CG $\sim 65\text{--}69\text{ ms}$, residuo relativo $\sim 10^{-13} \ll 10^{-8}$).
  - En $n = 2000$, CG llega a $2000$ con `skipSpdCheck` ($278\text{--}288\text{ ms}$), pero Jacobi es inestable frente al corte de $2000\text{ ms}$ ($1962.1\text{ ms}$ en corrida 1 vs $2026.5\text{ ms}$ en corrida 2).

## Constantes fijadas en `src/limits.ts`

> **Nota sobre la interfaz de usuario**: La UI de LinealAlRL aplica el límite común conservador de cada familia (`MAX_DIRECT_NUM_DIM = 500` para directos, `MAX_ITER_NUM_DIM = 1000` para iterativos) en las operaciones de pegado e importación. Los máximos por método superiores al común (Gauss/LU/Cholesky 1000×1000, CG 2000×2000) son de referencia empírica / benchmark y uso programático, no directamente alcanzables desde la entrada interactiva de la UI.

- `MAX_EXACT_DIM = 6` (sin cambio respecto a v0.1.0: rejilla interactiva y pasos exactos en `Rat`)
- `MAX_DIRECT_DIM_BY_METHOD = { gauss: 1000, lu: 1000, cholesky: 1000, qr: 500 }`
- `MAX_DIRECT_NUM_DIM = 500` (mínimo conservador de la familia directa)
- `MAX_ITER_DIM_BY_METHOD = { jacobi: 1000, cg: 2000 }` (medición empírica por método iterativo)
- `MAX_ITER_NUM_DIM = 1000` (máximo común estable para la familia iterativa)

## Verificación automática de las constantes

Desde el slice de menores R2-1, el bench carga `src/limits.ts` y al final compara
los máximos medidos con las constantes: si algún máximo medido queda **por debajo**
de su constante, el bench lo señala y termina con salida 1 (la constante promete
más de lo que la máquina entrega en esa corrida). Un máximo medido **por encima**
de la constante no es error: las constantes son topes conservadores (caso conocido:
Jacobi en n = 2000 oscila entre 1962.1 ms y 2026.5 ms entre corridas, por eso su
constante se queda en 1000 aunque alguna corrida lo dé válido en 2000); el bench
lo imprime como nota para que un humano decida si conviene subir la constante.
