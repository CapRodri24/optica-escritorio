// electron/preload.cjs
// - window.escritorio: solo lo usan las pantallas propias (configuración y errores);
//   el proceso principal rechaza estas llamadas si no vienen de file://.
// - window.optisystemEscritorio: la web lo usa para imprimir directo (solo desde la app).
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('escritorio', {
  estado: () => ipcRenderer.invoke('escritorio:estado'),
  probar: (datos) => ipcRenderer.invoke('escritorio:probar', datos),
  guardar: (datos) => ipcRenderer.invoke('escritorio:guardar', datos),
  reintentar: () => ipcRenderer.invoke('escritorio:reintentar'),
  configurar: () => ipcRenderer.invoke('escritorio:configurar'),
  abrirRegistro: () => ipcRenderer.invoke('escritorio:abrir-registro'),
  salir: () => ipcRenderer.invoke('escritorio:salir'),
})

contextBridge.exposeInMainWorld('optisystemEscritorio', {
  /** Recibe el PDF (ArrayBuffer) y lo manda a la impresora elegida, sin preguntar. */
  imprimirPdf: (datos) => ipcRenderer.invoke('escritorio:imprimir-pdf', new Uint8Array(datos)),
})
