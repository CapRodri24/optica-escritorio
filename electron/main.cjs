// electron/main.cjs
// OptiSystem Escritorio: arranca el servidor local (que también entrega la web),
// abre la ventana e imprime los tickets directo, sin ventana de impresión.
// Se actualiza sola desde GitHub Releases (actualizador.cjs).
const { app, BrowserWindow, Menu, dialog, ipcMain, session, shell } = require('electron')
const { spawn } = require('child_process')
const fs = require('fs')
const http = require('http')
const net = require('net')
const path = require('path')
const config = require('./config.cjs')
const actualizador = require('./actualizador.cjs')
const impresion = require('./impresion.cjs')

// Solo en desarrollo se puede cambiar (para probar con la app instalada abierta)
const PUERTO = (!app.isPackaged && Number(process.env.OPTI_PUERTO)) || 47331
const ORIGEN = `http://127.0.0.1:${PUERTO}`
const ESPERA_MAX_MS = 60_000

const RUTA_BACK = app.isPackaged ? path.join(process.resourcesPath, 'back') : path.join(__dirname, '..', 'back')
const RUTA_FRONT = app.isPackaged ? path.join(process.resourcesPath, 'front') : path.join(__dirname, '..', 'front', 'dist')
const PAGINAS = path.join(__dirname, 'paginas')

let ventana = null
let back = null
let saliendo = false
let ultimasLineas = []

// Solo para pruebas: otra carpeta de datos (no toca la configuración real)
if (process.env.OPTI_DATA_DIR) app.setPath('userData', path.resolve(process.env.OPTI_DATA_DIR))

// ============================================================
// Una sola instancia: si se abre de nuevo, se enfoca la existente
// ============================================================
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!ventana) return
    if (ventana.isMinimized()) ventana.restore()
    ventana.show()
    ventana.focus()
  })
  app.whenReady().then(iniciarApp)
}

// ============================================================
// Registro del servidor (para soporte)
// ============================================================
const rutaLog = () => path.join(app.getPath('userData'), 'logs', 'servidor.log')

function prepararLog() {
  const archivo = rutaLog()
  fs.mkdirSync(path.dirname(archivo), { recursive: true })
  try {
    if (fs.existsSync(archivo) && fs.statSync(archivo).size > 5 * 1024 * 1024) fs.renameSync(archivo, archivo + '.1')
  } catch {
    /* se sigue con el mismo archivo */
  }
  return fs.createWriteStream(archivo, { flags: 'a' })
}

// ============================================================
// Páginas propias (carga, configuración, error)
// ============================================================
function mostrarPagina(nombre, query = {}) {
  if (ventana) ventana.loadFile(path.join(PAGINAS, nombre), { query })
}

function mostrarError(titulo, mensaje) {
  const log = ultimasLineas.join('').slice(-3000)
  mostrarPagina('estado.html', { modo: 'error', titulo, mensaje, log })
}

// ============================================================
// Servidor local
// ============================================================
function puertoLibre(puerto) {
  return new Promise((resolve) => {
    const prueba = net.createServer()
    prueba.once('error', () => resolve(false))
    prueba.once('listening', () => prueba.close(() => resolve(true)))
    prueba.listen(puerto, '127.0.0.1')
  })
}

function detenerBack() {
  if (!back) return
  const proceso = back
  back = null
  proceso.removeAllListeners('exit')
  try {
    proceso.kill()
  } catch {
    /* ya terminó */
  }
}

function arrancarBack(conexion) {
  ultimasLineas = []
  const log = prepararLog()
  log.write(`\n===== ${new Date().toISOString()} OptiSystem Escritorio ${app.getVersion()} =====\n`)

  const proceso = spawn(process.execPath, [path.join(RUTA_BACK, 'index.js')], {
    cwd: RUTA_BACK,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      // Ejecuta el servidor con el Node que trae Electron
      ELECTRON_RUN_AS_NODE: '1',
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      PORT: String(PUERTO),
      STATIC_DIR: RUTA_FRONT,
      CORS_ORIGINS: ORIGEN,
      DB_HOST: conexion.host,
      DB_PORT: String(conexion.port),
      DB_NAME: conexion.database,
      DB_USER: conexion.user,
      DB_PASSWORD: conexion.password,
      JWT_SECRET: conexion.jwtSecret,
    },
  })

  const guardar = (texto) => {
    log.write(texto)
    ultimasLineas.push(texto)
    if (ultimasLineas.length > 80) ultimasLineas.shift()
  }
  proceso.stdout.on('data', (d) => guardar(d.toString()))
  proceso.stderr.on('data', (d) => guardar(d.toString()))
  proceso.on('exit', (codigo) => {
    guardar(`\n[Servidor terminado, código ${codigo}]\n`)
    log.end()
    if (back !== proceso) return
    back = null
    if (!saliendo) {
      mostrarError(
        'El servidor interno se detuvo',
        codigo === 1
          ? 'No se pudo conectar a la base de datos. Revisa internet o los datos de conexión.'
          : 'Ocurrió un error inesperado. Presiona Reintentar.'
      )
    }
  })
  back = proceso
  return proceso
}

function esperarBack(proceso) {
  const inicio = Date.now()
  return new Promise((resolve) => {
    const probar = () => {
      if (back !== proceso) return resolve(false)
      if (Date.now() - inicio > ESPERA_MAX_MS) return resolve(false)
      const req = http.get(`${ORIGEN}/login`, (res) => {
        res.resume()
        if (res.statusCode === 200) resolve(true)
        else setTimeout(probar, 400)
      })
      req.on('error', () => setTimeout(probar, 400))
      req.setTimeout(2000, () => req.destroy())
    }
    probar()
  })
}

async function iniciarSistema() {
  detenerBack()
  // Solo en desarrollo (sin instalar): la conexión puede venir de variables OPTI_DB_*.
  const conexion = !app.isPackaged && process.env.OPTI_DB_HOST
    ? { host: process.env.OPTI_DB_HOST, port: process.env.OPTI_DB_PORT || 5432, database: process.env.OPTI_DB_NAME || 'postgres',
        user: process.env.OPTI_DB_USER, password: process.env.OPTI_DB_PASSWORD, jwtSecret: 'desarrollo-local-solo-pruebas-0000000000' }
    : config.leer()
  if (!conexion) return mostrarPagina('configuracion.html')

  mostrarPagina('estado.html')

  if (!(await puertoLibre(PUERTO))) {
    return mostrarError(
      'El puerto está ocupado',
      `Otro programa está usando el puerto ${PUERTO} de esta PC. Ciérralo y presiona Reintentar.`
    )
  }

  const proceso = arrancarBack(conexion)
  const listo = await esperarBack(proceso)
  if (back !== proceso) return // terminó con error: ya se mostró
  if (!listo) {
    detenerBack()
    return mostrarError(
      'El servidor no respondió',
      'El servidor interno tardó demasiado en iniciar. Revisa la conexión a internet y presiona Reintentar.'
    )
  }
  ventana.loadURL(`${ORIGEN}/login`)
}

// ============================================================
// Conexión a la base (pantalla de configuración)
// ============================================================
function leerFormulario(datos) {
  const c = datos?.cadena ? config.desdeCadena(datos.cadena) : datos
  config.validar(c)
  return c
}

function explicarError(error) {
  const codigo = error.code || error.errors?.[0]?.code
  if (/relation .*usuario/.test(error.message || '')) return 'Conecta, pero esa base no tiene las tablas de OptiSystem'
  const conocidos = {
    '28P01': 'Usuario o contraseña de la base incorrectos',
    '3D000': 'La base de datos indicada no existe',
    ECONNREFUSED: 'El servidor rechazó la conexión. Revisa el servidor y el puerto.',
    ENOTFOUND: 'No se encontró el servidor. Revisa el nombre o la conexión a internet.',
    ETIMEDOUT: 'El servidor no respondió. Revisa la conexión a internet.',
    EAI_AGAIN: 'Sin conexión a internet o DNS no disponible',
  }
  if (conocidos[codigo]) return conocidos[codigo]
  return `No se pudo conectar: ${error.message || codigo || 'error desconocido'}`
}

async function probarConexion(c) {
  const { Client } = require('pg')
  const local = /^(localhost|127\.0\.0\.1|::1)$/.test(c.host)
  const cliente = new Client({
    host: c.host,
    port: Number(c.port) || 5432,
    database: c.database || 'postgres',
    user: c.user,
    password: c.password,
    ssl: local ? false : { rejectUnauthorized: false },
    connectionTimeoutMillis: 10_000,
  })
  try {
    await cliente.connect()
    await cliente.query('SELECT 1 FROM usuario LIMIT 1')
  } catch (error) {
    throw new Error(explicarError(error))
  } finally {
    cliente.end().catch(() => {})
  }
}

// Las páginas propias (file://) configuran la conexión; la web (ORIGEN) solo imprime.
const desdePaginaLocal = (evento) => (evento.senderFrame?.url || '').startsWith('file://')
const desdeLaApp = (evento) => (evento.senderFrame?.url || '').startsWith(`${ORIGEN}/`)

function registrarIpc() {
  const manejar = (canal, fn) =>
    ipcMain.handle(canal, async (evento, ...args) => {
      if (!desdePaginaLocal(evento)) throw new Error('No permitido')
      return fn(...args)
    })

  manejar('escritorio:estado', () => {
    const c = config.leer()
    return { version: app.getVersion(), conexion: c && { host: c.host, port: c.port, database: c.database, user: c.user } }
  })
  manejar('escritorio:probar', async (datos) => {
    try {
      await probarConexion(leerFormulario(datos))
      return { ok: true }
    } catch (error) {
      return { ok: false, error: error.message }
    }
  })
  manejar('escritorio:guardar', async (datos) => {
    try {
      const c = leerFormulario(datos)
      await probarConexion(c)
      config.guardar(c)
      iniciarSistema()
      return { ok: true }
    } catch (error) {
      return { ok: false, error: error.message }
    }
  })
  manejar('escritorio:reintentar', () => iniciarSistema())
  manejar('escritorio:configurar', () => {
    detenerBack()
    mostrarPagina('configuracion.html')
  })
  manejar('escritorio:abrir-registro', () => shell.openPath(rutaLog()))
  manejar('escritorio:salir', () => app.quit())

  // Impresión directa (desde la web dentro de la app)
  ipcMain.handle('escritorio:imprimir-pdf', async (evento, datos) => {
    if (!desdeLaApp(evento)) return { ok: false, error: 'No permitido' }
    try {
      await impresion.imprimirPdf(Buffer.from(datos), ventana)
      return { ok: true }
    } catch (error) {
      return { ok: false, error: error.message }
    }
  })
}

// ============================================================
// Ventana y seguridad
// ============================================================
const esDeLaApp = (url) => url.startsWith(`${ORIGEN}/`) || url === ORIGEN

function abrirFuera(url) {
  // Enlaces externos (WhatsApp) en el navegador; nada más
  if (/^https:\/\//i.test(url) || /^(whatsapp|mailto|tel):/i.test(url)) shell.openExternal(url)
}

function crearVentana() {
  ventana = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    backgroundColor: '#0f1a1c',
    title: 'OptiSystem',
    icon: path.join(PAGINAS, 'icono.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  })

  ventana.once('ready-to-show', () => {
    ventana.maximize()
    ventana.show()
  })

  const contenido = ventana.webContents
  contenido.setWindowOpenHandler(({ url }) => {
    abrirFuera(url)
    return { action: 'deny' }
  })
  contenido.on('will-navigate', (evento, url) => {
    if (esDeLaApp(url) || url.startsWith('file://')) return
    evento.preventDefault()
    abrirFuera(url)
  })
  contenido.on('render-process-gone', (_e, detalle) => {
    if (detalle.reason !== 'clean-exit') contenido.reload()
  })
  ventana.on('page-title-updated', (evento) => evento.preventDefault())
  ventana.on('closed', () => {
    ventana = null
  })
}

function configurarSesion() {
  const permitidos = new Set(['clipboard-sanitized-write', 'fullscreen'])
  session.defaultSession.setPermissionRequestHandler((wc, permiso, callback) => {
    callback(permitidos.has(permiso) && esDeLaApp(wc.getURL()))
  })
  session.defaultSession.setPermissionCheckHandler((_wc, permiso, origen) => permitidos.has(permiso) && origen === ORIGEN)
}

function crearMenu() {
  const plantilla = [
    {
      label: 'Ver',
      submenu: [
        { label: 'Recargar', accelerator: 'F5', click: () => ventana?.webContents.reload() },
        { type: 'separator' },
        { role: 'zoomIn', label: 'Acercar' },
        { role: 'zoomOut', label: 'Alejar' },
        { role: 'resetZoom', label: 'Tamaño normal' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Pantalla completa' },
      ],
    },
    {
      label: 'Impresora',
      submenu: [
        { label: 'Elegir impresora de tickets...', click: () => impresion.elegirImpresora(ventana) },
        { label: 'Imprimir página de prueba', click: () => impresion.imprimirPrueba(ventana) },
      ],
    },
    {
      label: 'Sistema',
      submenu: [
        {
          label: 'Cambiar conexión a la base...',
          click: async () => {
            const r = await dialog.showMessageBox(ventana, {
              type: 'warning',
              buttons: ['Cambiar conexión', 'Cancelar'],
              defaultId: 1,
              cancelId: 1,
              message: '¿Cambiar la conexión a la base de datos?',
              detail: 'Se cerrará la sesión actual en esta PC.',
            })
            if (r.response === 0) {
              detenerBack()
              mostrarPagina('configuracion.html')
            }
          },
        },
        { label: 'Buscar actualizaciones', click: () => actualizador.buscarManual() },
        { label: 'Abrir registro de errores', click: () => shell.openPath(rutaLog()) },
        { label: 'Herramientas de desarrollo', accelerator: 'Ctrl+Shift+I', role: 'toggleDevTools' },
        { type: 'separator' },
        {
          label: 'Acerca de',
          click: () =>
            dialog.showMessageBox(ventana, {
              type: 'info',
              message: 'OptiSystem Escritorio',
              detail: `Versión ${app.getVersion()}\nSpiderLabs Systems`,
            }),
        },
        { type: 'separator' },
        { role: 'quit', label: 'Salir' },
      ],
    },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(plantilla))
}

// ============================================================
// Ciclo de vida
// ============================================================
function iniciarApp() {
  app.setAppUserModelId('com.spiderlabs.optisystemescritorio')
  configurarSesion()
  registrarIpc()
  crearMenu()
  crearVentana()
  iniciarSistema()
  actualizador.configurar()
}

app.on('before-quit', () => {
  saliendo = true
  detenerBack()
})

app.on('window-all-closed', () => app.quit())
