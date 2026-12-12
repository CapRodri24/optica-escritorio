// electron/impresion.cjs
// Imprime los tickets (PDF de 80 mm) directo en la impresora elegida, sin ventana
// de impresión. Usa pdf-to-printer (SumatraPDF) en tamaño real: cada PDF es un
// trabajo aparte, así la térmica corta entre hojas.
const { app, dialog } = require('electron')
const fs = require('fs')
const os = require('os')
const path = require('path')

const archivoConfig = () => path.join(app.getPath('userData'), 'impresora.json')

function leerImpresora() {
  try {
    return JSON.parse(fs.readFileSync(archivoConfig(), 'utf8')).nombre || null
  } catch {
    return null
  }
}

function guardarImpresora(nombre) {
  fs.mkdirSync(path.dirname(archivoConfig()), { recursive: true })
  fs.writeFileSync(archivoConfig(), JSON.stringify({ nombre }))
}

// pdf-to-printer trae SumatraPDF; empaquetado debe leerse fuera del .asar.
function libreria() {
  const lib = require('pdf-to-printer')
  return lib
}
const sumatra = () => {
  const ruta = require.resolve('pdf-to-printer').replace('app.asar', 'app.asar.unpacked')
  return path.join(path.dirname(ruta), 'SumatraPDF-3.4.6-32.exe')
}

async function impresoras(ventana) {
  const lista = await ventana.webContents.getPrintersAsync()
  return lista.map((p) => ({ nombre: p.name, porDefecto: !!p.isDefault }))
}

/** Pide elegir la impresora de tickets (se recuerda en esta PC). */
async function elegirImpresora(ventana) {
  const lista = await impresoras(ventana)
  if (lista.length === 0) {
    await dialog.showMessageBox(ventana, { type: 'warning', message: 'No hay impresoras instaladas en esta PC.' })
    return null
  }
  const actual = leerImpresora()
  const botones = lista.slice(0, 10).map((p) => `${p.nombre}${p.nombre === actual ? '  ✓' : ''}${p.porDefecto ? '  (predeterminada)' : ''}`)
  const r = await dialog.showMessageBox(ventana, {
    type: 'question',
    title: 'Impresora de tickets',
    message: 'Elige la impresora donde salen los tickets',
    detail: actual ? `Ahora: ${actual}` : 'Sin elegir: se usa la impresora predeterminada de Windows.',
    buttons: [...botones, 'Cancelar'],
    cancelId: botones.length,
    noLink: true,
  })
  if (r.response >= botones.length) return null
  const nombre = lista[r.response].nombre
  guardarImpresora(nombre)
  return nombre
}

let cola = Promise.resolve()

/** Imprime un PDF (Buffer) en la impresora elegida, uno tras otro. */
function imprimirPdf(datos, ventana) {
  const trabajo = cola.then(async () => {
    let impresora = leerImpresora()
    if (!impresora && ventana) {
      const lista = await impresoras(ventana)
      impresora = lista.find((p) => p.porDefecto)?.nombre || null
    }
    const archivo = path.join(os.tmpdir(), `optisystem-${Date.now()}-${Math.random().toString(36).slice(2)}.pdf`)
    fs.writeFileSync(archivo, datos)
    try {
      await libreria().print(archivo, {
        printer: impresora || undefined,
        scale: 'noscale', // tamaño real (80 mm), sin achicar ni agrandar
        silent: true,
        sumatraPdfPath: app.isPackaged ? sumatra() : undefined,
      })
    } finally {
      setTimeout(() => fs.rm(archivo, { force: true }, () => {}), 30_000)
    }
  })
  cola = trabajo.catch(() => undefined)
  return trabajo
}

/** Ticket corto para comprobar la impresora. */
async function imprimirPrueba(ventana) {
  try {
    const { jsPDF } = require('jspdf')
    const doc = new jsPDF({ unit: 'mm', format: [80, 60] })
    doc.setFontSize(14)
    doc.text('OptiSystem', 40, 15, { align: 'center' })
    doc.setFontSize(10)
    doc.text('Página de prueba', 40, 25, { align: 'center' })
    doc.text(new Date().toLocaleString('es-BO'), 40, 33, { align: 'center' })
    doc.text(`Impresora: ${leerImpresora() || 'predeterminada'}`, 40, 41, { align: 'center' })
    await imprimirPdf(Buffer.from(doc.output('arraybuffer')), ventana)
    await dialog.showMessageBox(ventana, { type: 'info', message: 'Se envió la página de prueba.' })
  } catch (error) {
    await dialog.showMessageBox(ventana, { type: 'error', message: 'No se pudo imprimir', detail: error.message })
  }
}

module.exports = { imprimirPdf, elegirImpresora, imprimirPrueba, leerImpresora }
