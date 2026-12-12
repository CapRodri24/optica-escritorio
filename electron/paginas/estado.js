const $ = (id) => document.getElementById(id)
const params = new URLSearchParams(location.search)

if (params.get('modo') === 'error') {
  $('titulo').textContent = params.get('titulo') || 'No se pudo iniciar'
  $('detalle').textContent = params.get('mensaje') || ''
  $('girando').hidden = true
  $('acciones').hidden = false
  const log = params.get('log')
  if (log) {
    $('log').textContent = log
    $('detalles').hidden = false
  }
}

$('reintentar').addEventListener('click', () => window.escritorio.reintentar())
$('configurar').addEventListener('click', () => window.escritorio.configurar())
$('registro').addEventListener('click', () => window.escritorio.abrirRegistro())
$('salir').addEventListener('click', () => window.escritorio.salir())
