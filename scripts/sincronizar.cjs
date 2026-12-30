// scripts/sincronizar.cjs
// Copia el servidor (optical-back) y la web (optical-front) a este proyecto antes de
// publicar. Así la app de escritorio lleva exactamente lo mismo que la web.
//   node scripts/sincronizar.cjs [carpetaBack] [carpetaFront]
// Por defecto usa las carpetas hermanas ../optical-back y ../optical-front.
const fs = require('fs')
const path = require('path')

const raiz = path.join(__dirname, '..')
const origenBack = path.resolve(process.argv[2] || path.join(raiz, '..', 'optical-back'))
const origenFront = path.resolve(process.argv[3] || path.join(raiz, '..', 'optical-front'))

// Nunca se copian secretos, dependencias, compilados ni datos (.sql, respaldos, planillas).
const fuera = new Set(['node_modules', '.git', 'dist', '.env', '.env.local', '.env.production', 'migraciones', 'base.sql', 'respaldos', '.vercel', '.netlify'])
const copiar = (de, a) => {
  // Se vacía la carpeta salvo node_modules (reinstalar tarda).
  if (fs.existsSync(a)) for (const x of fs.readdirSync(a)) if (x !== 'node_modules') fs.rmSync(path.join(a, x), { recursive: true, force: true })
  fs.cpSync(de, a, { recursive: true, filter: (f) => !fuera.has(path.basename(f)) && !/\.env(\..*)?$/.test(path.basename(f)) && !/\.(sql|dump|xlsx?|csv)$/i.test(f) })
}

for (const [de, a] of [[origenBack, 'back'], [origenFront, 'front']]) {
  if (!fs.existsSync(path.join(de, 'package.json'))) throw new Error(`No se encontró el proyecto en ${de}`)
  copiar(de, path.join(raiz, a))
  console.log(`Copiado ${de} → ${a}/`)
}
// La web dentro de la app usa el servidor local (mismo origen).
fs.writeFileSync(path.join(raiz, 'front', '.env.production'), '# App de escritorio: el servidor local entrega la web y la API\nVITE_API_URL=/api\n')
console.log('Listo. Ahora: npm run instalar')
