// Pruebas de importadores de matrices y sistemas: Spreadsheet (XLSX, XLS, ODS), CSV y Augmented.
import XLSX from 'xlsx'
import {
  DEFAULT_MAX_SPREADSHEET_DIM,
  MAX_SPREADSHEET_BYTES,
  aoaToNumeros,
  dividirAumentada,
  importSpreadsheet,
  loadSpreadsheet,
  loadSpreadsheetFromBuffer,
  parseCsv,
} from '../src/importers/index.ts'
import { gaussSolveNum } from '../src/numeric.ts'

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

async function runTests(): Promise<void> {
  // ==========================================
  // 1. Spreadsheet: XLSX, XLS, ODS
  // ==========================================

  // Crear libro XLSX con 2 hojas:
  // - "Sistema": 2×3 aumentada (x = [2, 3])
  // - "Matriz2x2": 2×2
  const wbXlsx = XLSX.utils.book_new()
  const wsSistema = XLSX.utils.aoa_to_sheet([
    [2, 1, 7],
    [1, -1, -1],
  ])
  const wsMatriz = XLSX.utils.aoa_to_sheet([
    [10, 20],
    [30, 40],
  ])
  XLSX.utils.book_append_sheet(wbXlsx, wsSistema, 'Sistema')
  XLSX.utils.book_append_sheet(wbXlsx, wsMatriz, 'Matriz2x2')

  const bufXlsx = XLSX.write(wbXlsx, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  const bookXlsx = await loadSpreadsheetFromBuffer(bufXlsx, 'prueba.xlsx')

  check(
    'Spreadsheet XLSX: contiene las 2 hojas esperadas',
    bookXlsx.sheetNames.length === 2 &&
      bookXlsx.sheetNames[0] === 'Sistema' &&
      bookXlsx.sheetNames[1] === 'Matriz2x2',
  )

  const hojaSistema = bookXlsx.importSheet('Sistema')
  check(
    'Spreadsheet XLSX: importSheet("Sistema") devuelve matriz 2×3 como cadenas',
    hojaSistema.length === 2 &&
      hojaSistema[0].length === 3 &&
      hojaSistema[0][0] === '2' &&
      hojaSistema[0][1] === '1' &&
      hojaSistema[0][2] === '7' &&
      hojaSistema[1][0] === '1' &&
      hojaSistema[1][1] === '-1' &&
      hojaSistema[1][2] === '-1',
  )

  const hojaMatriz = bookXlsx.importSheet('Matriz2x2')
  check(
    'Spreadsheet XLSX: importSheet("Matriz2x2") devuelve matriz 2×2 como cadenas',
    hojaMatriz.length === 2 &&
      hojaMatriz[0][0] === '10' &&
      hojaMatriz[1][1] === '40',
  )

  let errInexistente = ''
  try {
    bookXlsx.importSheet('NoExiste')
  } catch (e) {
    errInexistente = (e as Error).message
  }
  check(
    'Spreadsheet XLSX: error si la hoja no existe («No existe la hoja «X».»)',
    errInexistente === 'No existe la hoja «NoExiste».',
  )

  // ODS real generado con SheetJS
  const wbOds = XLSX.utils.book_new()
  const wsOds = XLSX.utils.aoa_to_sheet([
    [2, 1, 7],
    [1, -1, -1],
  ])
  XLSX.utils.book_append_sheet(wbOds, wsOds, 'HojaODS')
  const bufOds = XLSX.write(wbOds, { type: 'array', bookType: 'ods' }) as ArrayBuffer
  const bookOds = await loadSpreadsheetFromBuffer(bufOds, 'prueba.ods')

  check(
    'Spreadsheet ODS: lee archivo ODS real generado por la librería',
    bookOds.sheetNames.length === 1 && bookOds.sheetNames[0] === 'HojaODS',
  )
  const hojaOds = bookOds.importSheet('HojaODS')
  check(
    'Spreadsheet ODS: importa datos idénticos',
    hojaOds.length === 2 &&
      hojaOds[0][0] === '2' &&
      hojaOds[0][2] === '7' &&
      hojaOds[1][1] === '-1',
  )

  // XLS (BIFF8) generado con SheetJS
  let xlsEscrituraOk = false
  try {
    const wbXls = XLSX.utils.book_new()
    const wsXls = XLSX.utils.aoa_to_sheet([
      [2, 1, 7],
      [1, -1, -1],
    ])
    XLSX.utils.book_append_sheet(wbXls, wsXls, 'HojaXLS')
    const bufXls = XLSX.write(wbXls, { type: 'array', bookType: 'xls' }) as ArrayBuffer
    const bookXls = await loadSpreadsheetFromBuffer(bufXls, 'prueba.xls')
    const hojaXls = bookXls.importSheet('HojaXLS')
    xlsEscrituraOk =
      bookXls.sheetNames[0] === 'HojaXLS' &&
      hojaXls.length === 2 &&
      hojaXls[0][0] === '2' &&
      hojaXls[1][2] === '-1'
  } catch {
    xlsEscrituraOk = false
  }
  check(
    'Spreadsheet XLS: lectura y escritura de formato binario XLS (BIFF8)',
    xlsEscrituraOk,
  )

  // Celdas especiales: fechas (AAAA-MM-DD), booleanos y celdas vacías
  const wbTipos = XLSX.utils.book_new()
  const wsTipos = XLSX.utils.aoa_to_sheet([
    [new Date(Date.UTC(2026, 4, 15)), true, false, null, 'texto'],
  ])
  XLSX.utils.book_append_sheet(wbTipos, wsTipos, 'Tipos')
  const bufTipos = XLSX.write(wbTipos, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  const bookTipos = await loadSpreadsheetFromBuffer(bufTipos)
  const hojaTipos = bookTipos.importSheet('Tipos')
  check(
    'Spreadsheet: formatos de celdas especiales (fechas AAAA-MM-DD, booleanos, vacíos)',
    hojaTipos[0][0] === '2026-05-15' &&
      hojaTipos[0][1] === 'true' &&
      hojaTipos[0][2] === 'false' &&
      hojaTipos[0][3] === '' &&
      hojaTipos[0][4] === 'texto',
  )

  // Celdas combinadas: el valor queda solo en la celda superior izquierda y el resto vacío
  const wsMerges = XLSX.utils.aoa_to_sheet([
    [42, ''],
    ['', ''],
  ])
  wsMerges['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 1, c: 1 } }]
  const wbMerges = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wbMerges, wsMerges, 'Merges')
  const bufMerges = XLSX.write(wbMerges, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  const bookMerges = await loadSpreadsheetFromBuffer(bufMerges)
  const hojaMerges = bookMerges.importSheet('Merges')
  check(
    'Spreadsheet: celdas combinadas no se propagan (valor solo en celda superior izquierda)',
    hojaMerges[0][0] === '42' &&
      hojaMerges[0][1] === '' &&
      hojaMerges[1][0] === '' &&
      hojaMerges[1][1] === '',
  )

  // loadSpreadsheet y importSpreadsheet con File
  const fileXlsx = new File([bufXlsx], 'sistema.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const bookFromFile = await loadSpreadsheet(fileXlsx)
  check(
    'loadSpreadsheet(File) carga correctamente desde objeto File',
    bookFromFile.sheetNames.length === 2,
  )

  const defaultSheetData = await importSpreadsheet(fileXlsx)
  check(
    'importSpreadsheet(File) importa por omisión la primera hoja',
    defaultSheetData.length === 2 && defaultSheetData[0][0] === '2',
  )

  const specificSheetData = await importSpreadsheet(fileXlsx, 'Matriz2x2')
  check(
    'importSpreadsheet(File, "Matriz2x2") importa la hoja solicitada',
    specificSheetData.length === 2 && specificSheetData[0][0] === '10',
  )

  // ==========================================
  // Robustez y límites de Spreadsheet (Fix R2-2)
  // ==========================================

  // IMPORTANTE 2: Buffer de 0 bytes rechazado explícitamente
  let errVacio = ''
  try {
    await loadSpreadsheetFromBuffer(new ArrayBuffer(0))
  } catch (e) {
    errVacio = (e as Error).message
  }
  check(
    'Spreadsheet: rechaza buffer de 0 bytes («El archivo está vacío.»)',
    errVacio === 'El archivo está vacío.',
  )

  // IMPORTANTE 1: Buffer que supera el tope en bytes
  let errTopeBytes = ''
  try {
    const bufExceso = new ArrayBuffer(200)
    await loadSpreadsheetFromBuffer(bufExceso, 'exceso.xlsx', DEFAULT_MAX_SPREADSHEET_DIM, 100)
  } catch (e) {
    errTopeBytes = (e as Error).message
  }
  check(
    'Spreadsheet: rechaza buffer que supera el tope en bytes indicando tamaño y límite',
    errTopeBytes.includes('demasiado grande') &&
      errTopeBytes.includes('200 B') &&
      errTopeBytes.includes('100 B'),
  )

  let errTopeDefault = ''
  try {
    const buf11MB = new ArrayBuffer(11 * 1024 * 1024)
    await loadSpreadsheetFromBuffer(buf11MB, 'grande.xlsx')
  } catch (e) {
    errTopeDefault = (e as Error).message
  }
  check(
    'Spreadsheet: rechaza archivo mayor al tope por omisión de 10 MB (11 MB > 10 MB)',
    errTopeDefault.includes('demasiado grande') &&
      errTopeDefault.includes('11 MB') &&
      errTopeDefault.includes('10 MB'),
  )

  // IMPORTANTE 1: Hoja con !ref mayor que el tope de dimensión (construida con SheetJS)
  const wbRefGrande = XLSX.utils.book_new()
  const wsRefGrande = XLSX.utils.aoa_to_sheet([['1']])
  wsRefGrande['!ref'] = 'A1:A2005' // 2005 filas supera el tope por defecto de 2000
  XLSX.utils.book_append_sheet(wbRefGrande, wsRefGrande, 'HojaGrande')
  const bufRefGrande = XLSX.write(wbRefGrande, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  const bookRefGrande = await loadSpreadsheetFromBuffer(bufRefGrande, 'refgrande.xlsx')

  let errRefGrande = ''
  try {
    bookRefGrande.importSheet('HojaGrande')
  } catch (e) {
    errRefGrande = (e as Error).message
  }
  check(
    'Spreadsheet: rechaza hoja con !ref mayor que el tope (2005 filas > 2000) antes de materializarla',
    errRefGrande.includes('supera el tamaño máximo') &&
      errRefGrande.includes('2005 filas') &&
      errRefGrande.includes('2000 filas'),
  )

  // Hoja con !ref mayor que maxDim personalizado
  let errRefParam = ''
  try {
    // wsSistema tiene 2 filas; con maxDim = 1 se debe rechazar
    bookXlsx.importSheet('Sistema', 1)
  } catch (e) {
    errRefParam = (e as Error).message
  }
  check(
    'Spreadsheet: respeta maxDim recibido como parámetro en importSheet',
    errRefParam.includes('supera el tamaño máximo') &&
      errRefParam.includes('2 filas') &&
      errRefParam.includes('1 filas'),
  )

  // Guard de columnas en importSheet (maxColsOverride y maxColsParam)
  let errColParam = ''
  try {
    // wsSistema tiene 2 filas y 3 columnas; con maxCols = 2 debe ser rechazada
    bookXlsx.importSheet('Sistema', 2, 2)
  } catch (e) {
    errColParam = (e as Error).message
  }
  check(
    'Spreadsheet: respeta maxCols recibido como parámetro en importSheet (rechaza 3 cols > 2 cols)',
    errColParam.includes('supera el tamaño máximo') &&
      errColParam.includes('3 columnas') &&
      errColParam.includes('2 columnas'),
  )

  const hojaColOk = bookXlsx.importSheet('Sistema', 2, 3)
  check(
    'Spreadsheet: hoja de 3 columnas es aceptada cuando maxCols = 3',
    hojaColOk.length === 2 && hojaColOk[0].length === 3,
  )

  // Archivo normal sigue importándose sin verse afectado
  const hojaNormalSigueOk = bookXlsx.importSheet('Sistema')
  check(
    'Spreadsheet: archivo normal 2×3 aumentada sigue importándose correctamente',
    hojaNormalSigueOk.length === 2 &&
      hojaNormalSigueOk[0].length === 3 &&
      hojaNormalSigueOk[0][0] === '2' &&
      hojaNormalSigueOk[0][1] === '1' &&
      hojaNormalSigueOk[0][2] === '7' &&
      hojaNormalSigueOk[1][0] === '1' &&
      hojaNormalSigueOk[1][1] === '-1' &&
      hojaNormalSigueOk[1][2] === '-1',
  )

  // ==========================================
  // 2. CSV Parser
  // ==========================================

  // Separador punto y coma (;)
  const csvPuntoComa = parseCsv('2;1;7\n1;-1;-1')
  check(
    'CSV: separador punto y coma (;)',
    csvPuntoComa.ok &&
      csvPuntoComa.datos.length === 2 &&
      csvPuntoComa.datos[0][0] === '2' &&
      csvPuntoComa.datos[0][2] === '7' &&
      csvPuntoComa.datos[1][1] === '-1',
  )

  // Separador coma (,)
  const csvComa = parseCsv('2,1,7\n1,-1,-1')
  check(
    'CSV: separador coma (,)',
    csvComa.ok &&
      csvComa.datos.length === 2 &&
      csvComa.datos[0][1] === '1' &&
      csvComa.datos[1][2] === '-1',
  )

  // Separador tabulador (\t)
  const csvTab = parseCsv('2\t1\t7\n1\t-1\t-1')
  check(
    'CSV: separador tabulador (\\t)',
    csvTab.ok &&
      csvTab.datos.length === 2 &&
      csvTab.datos[0][0] === '2' &&
      csvTab.datos[1][0] === '1',
  )

  // Coma decimal con separador ';' y tabulador
  const csvComaDecPuntoComa = parseCsv('0,5;1,25;7\n1;-1;-1')
  check(
    'CSV: coma decimal respetada cuando el separador es ;',
    csvComaDecPuntoComa.ok && csvComaDecPuntoComa.datos[0][0] === '0,5',
  )

  const csvComaDecTab = parseCsv('0,5\t1,25\t7\n1\t-1\t-1')
  check(
    'CSV: coma decimal respetada cuando el separador es tabulador',
    csvComaDecTab.ok && csvComaDecTab.datos[0][0] === '0,5',
  )

  // Comillas con coma dentro (separador coma)
  const csvComillasConComa = parseCsv('"2,5",1,7\n1,-1,-1')
  check(
    'CSV: comillas con coma dentro no dividen el campo',
    csvComillasConComa.ok &&
      csvComillasConComa.datos[0][0] === '2,5' &&
      csvComillasConComa.datos[0].length === 3,
  )

  // Comillas con salto de línea dentro
  const csvComillasConSalto = parseCsv('"linea 1\ncon salto",2\n3,4')
  check(
    'CSV: salto de línea dentro de comillas preservado',
    csvComillasConSalto.ok &&
      csvComillasConSalto.datos.length === 2 &&
      csvComillasConSalto.datos[0][0] === 'linea 1\ncon salto',
  )

  // Comillas escapadas ("")
  const csvComillasEscapadas = parseCsv('"valor con ""comillas""",10\n1,2')
  check(
    'CSV: comillas dobles escapadas ("")',
    csvComillasEscapadas.ok &&
      csvComillasEscapadas.datos[0][0] === 'valor con "comillas"',
  )

  // Saltos de línea CRLF (\r\n) y salto final
  const csvCrlf = parseCsv('2;1;7\r\n1;-1;-1\r\n')
  check(
    'CSV: soporta saltos de línea \\r\\n y salto final',
    csvCrlf.ok && csvCrlf.datos.length === 2 && csvCrlf.datos[1][2] === '-1',
  )

  // Error: fila con distinto número de columnas (indica la fila)
  const csvDistintoLargo = parseCsv('1,2,3\n4,5\n6,7,8')
  check(
    'CSV: rechaza filas con distinto número de columnas indicando la fila',
    !csvDistintoLargo.ok &&
      csvDistintoLargo.error.includes('fila 2') &&
      csvDistintoLargo.error.includes('columnas'),
  )

  // Error: comilla sin cerrar
  const csvComillaSinCerrar = parseCsv('1,2\n"comilla sin cerrar,3')
  check(
    'CSV: rechaza comilla sin cerrar con mensaje claro',
    !csvComillaSinCerrar.ok &&
      csvComillaSinCerrar.error.toLowerCase().includes('comilla sin cerrar'),
  )

  // Error: texto vacío
  const csvVacio = parseCsv('')
  const csvSoloEspacios = parseCsv('   \r\n\t\n  ')
  check(
    'CSV: rechaza texto vacío o solo espacios en blanco',
    !csvVacio.ok &&
      csvVacio.error.toLowerCase().includes('vacío') &&
      !csvSoloEspacios.ok &&
      csvSoloEspacios.error.toLowerCase().includes('vacío'),
  )

  // ==========================================
  // 3. aoaToNumeros
  // ==========================================

  // Números y cadenas numéricas estándar, científica, fracciones y coma decimal
  const aoaValida = [
    ['2', '1/2', '0,5'],
    ['-3/4', '  1 / 2  ', '1e3'],
    ['-2.5', '1.5e-3', 42],
  ]
  const resAoa = aoaToNumeros(aoaValida, 6)
  check(
    'aoaToNumeros: parsea fracciones, coma decimal, notación científica y números nativos',
    resAoa.ok &&
      Math.abs(resAoa.datos[0][0] - 2) < 1e-12 &&
      Math.abs(resAoa.datos[0][1] - 0.5) < 1e-12 &&
      Math.abs(resAoa.datos[0][2] - 0.5) < 1e-12 &&
      Math.abs(resAoa.datos[1][0] - -0.75) < 1e-12 &&
      Math.abs(resAoa.datos[1][1] - 0.5) < 1e-12 &&
      Math.abs(resAoa.datos[1][2] - 1000) < 1e-12 &&
      Math.abs(resAoa.datos[2][0] - -2.5) < 1e-12 &&
      Math.abs(resAoa.datos[2][1] - 0.0015) < 1e-12 &&
      Math.abs(resAoa.datos[2][2] - 42) < 1e-12,
  )

  // Filas vacías ignoradas (al inicio, en medio y al final)
  const aoaConFilasVacias = [
    ['', '  ', ''],
    ['1', '2'],
    [],
    ['3', '4'],
    ['', ''],
  ]
  const resFilasVacias = aoaToNumeros(aoaConFilasVacias, 6)
  check(
    'aoaToNumeros: ignora filas totalmente vacías al inicio, medio y final',
    resFilasVacias.ok &&
      resFilasVacias.datos.length === 2 &&
      resFilasVacias.datos[0][0] === 1 &&
      resFilasVacias.datos[1][1] === 4,
  )

  // Columnas finales totalmente vacías ignoradas
  const aoaColFinalVacia = [
    ['1', '2', '', ''],
    ['3', '4', '', ''],
  ]
  const resColVacia = aoaToNumeros(aoaColFinalVacia, 6)
  check(
    'aoaToNumeros: ignora columnas finales totalmente vacías',
    resColVacia.ok &&
      resColVacia.datos.length === 2 &&
      resColVacia.datos[0].length === 2 &&
      resColVacia.datos[1][1] === 4,
  )

  // Error: celda vacía interior con coordenadas (1-based)
  const aoaCeldaVacia = [
    ['1', '2', '3'],
    ['4', '', '6'],
  ]
  const resCeldaVacia = aoaToNumeros(aoaCeldaVacia, 6)
  check(
    'aoaToNumeros: rechaza celda vacía interior con coordenadas (fila 2, columna 2)',
    !resCeldaVacia.ok &&
      resCeldaVacia.error.includes('fila 2') &&
      resCeldaVacia.error.includes('columna 2'),
  )

  // Error: celda no numérica muestra el texto tal cual y coordenadas
  const aoaNoNum = [
    ['1', 'abc', '3'],
    ['4', '5', '6'],
  ]
  const resNoNum = aoaToNumeros(aoaNoNum, 6)
  check(
    'aoaToNumeros: rechaza celda no numérica mostrando el texto («abc») y coordenadas (fila 1, columna 2)',
    !resNoNum.ok &&
      resNoNum.error.includes('fila 1') &&
      resNoNum.error.includes('columna 2') &&
      resNoNum.error.includes('abc'),
  )

  // Error: matriz vacía
  const aoaVacia1 = aoaToNumeros([], 6)
  const aoaVacia2 = aoaToNumeros([['', ''], ['', '']], 6)
  check(
    'aoaToNumeros: rechaza matriz vacía',
    !aoaVacia1.ok &&
      aoaVacia1.error.includes('vacía') &&
      !aoaVacia2.ok &&
      aoaVacia2.error.includes('vacía'),
  )

  // Error: fila con distinto largo
  const aoaDistintoLargo = [
    ['1', '2', '3'],
    ['4', '5'],
  ]
  const resDistintoLargo = aoaToNumeros(aoaDistintoLargo, 6)
  check(
    'aoaToNumeros: rechaza fila con distinto largo indicando fila y columnas',
    !resDistintoLargo.ok &&
      resDistintoLargo.error.includes('fila 2') &&
      resDistintoLargo.error.includes('distinto largo'),
  )

  // Error: dimensión mayor que maxDim
  const aoa3x3 = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
  ]
  const resDimExcedida = aoaToNumeros(aoa3x3, 2)
  check(
    'aoaToNumeros: rechaza dimensión mayor que maxDim («La matriz es de 3×3, pero el máximo permitido es 2×2.»)',
    !resDimExcedida.ok &&
      resDimExcedida.error.includes('La matriz es de 3×3') &&
      resDimExcedida.error.includes('máximo permitido es 2×2'),
  )

  // ==========================================
  // 4. dividirAumentada
  // ==========================================

  // Ejemplo canónico Francisco: 2×2 con x = [2, 3]
  // 2x + y = 7
  // x - y = -1
  const datosFrancisco = [
    [2, 1, 7],
    [1, -1, -1],
  ]
  const divSistema = dividirAumentada(datosFrancisco, 'sistema')
  check(
    'dividirAumentada: parte sistema 2×2 en A (2×2) y b (longitud 2)',
    divSistema.ok &&
      divSistema.a.length === 2 &&
      divSistema.a[0][0] === 2 &&
      divSistema.a[0][1] === 1 &&
      divSistema.a[1][0] === 1 &&
      divSistema.a[1][1] === -1 &&
      Array.isArray(divSistema.b) &&
      divSistema.b.length === 2 &&
      divSistema.b[0] === 7 &&
      divSistema.b[1] === -1,
  )

  // Resolver con gaussSolveNum del slice R2-1 da exactamente x = [2, 3]
  if (divSistema.ok && divSistema.b) {
    const sol = gaussSolveNum(divSistema.a, divSistema.b)
    const errX0 = Math.abs(sol.x[0] - 2)
    const errX1 = Math.abs(sol.x[1] - 3)
    check(
      'dividirAumentada + gaussSolveNum: resuelve sistema Francisco con solución x = [2, 3]',
      errX0 < 1e-12 && errX1 < 1e-12,
    )
  } else {
    check('dividirAumentada + gaussSolveNum', false)
  }

  // Error: A no cuadrada en modo 'sistema'
  const datosNoCuadrada = [
    [1, 2, 3, 4],
    [5, 6, 7, 8],
  ]
  const divNoCuadrada = dividirAumentada(datosNoCuadrada, 'sistema')
  check(
    'dividirAumentada: A no cuadrada devuelve error en español explicando filas y columnas',
    !divNoCuadrada.ok &&
      divNoCuadrada.error.includes(
        'Para resolver Ax = b la matriz A debe ser cuadrada: el archivo trae 2 filas y 4 columnas, así que A sería de 2×3.',
      ),
  )

  // Error: sistema con menos de 2 columnas (ej. 2×1)
  const datos1Col = [[1], [2]]
  const div1Col = dividirAumentada(datos1Col, 'sistema')
  check(
    'dividirAumentada: sistema con menos de 2 columnas da error de A no cuadrada',
    !div1Col.ok && div1Col.error.includes('Para resolver Ax = b la matriz A debe ser cuadrada'),
  )

  // Modo 'matriz': devuelve la matriz tal cual sin vector b
  const divMatriz = dividirAumentada(datosFrancisco, 'matriz')
  check(
    'dividirAumentada: modo "matriz" devuelve matriz intacta 2×3 sin b',
    divMatriz.ok &&
      divMatriz.a.length === 2 &&
      divMatriz.a[0].length === 3 &&
      divMatriz.a[0][2] === 7 &&
      divMatriz.b === undefined,
  )

  // Fin
  if (failed > 0) {
    process.exit(1)
  }
  console.log(`\nimporters: ${passed} comprobaciones pasaron.`)
}

runTests().catch((err) => {
  console.error('Error no capturado en pruebas:', err)
  process.exit(1)
})
