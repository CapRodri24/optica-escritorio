# OptiSystem Escritorio

Aplicación de escritorio (Electron) de OptiSystem. Trae el servidor (`back/`, copia de
`optical-back`) y la web (`front/`, copia de `optical-front`); el servidor corre dentro
de la app y se conecta a la base de datos (Supabase).

## Cómo funciona

1. Una sola instancia: si se abre de nuevo, enfoca la que ya está abierta.
2. La primera vez pide los datos de conexión a la base. Se guardan **cifrados** con el
   cifrado de Windows del usuario en `%APPDATA%\OptiSystem Escritorio\conexion.dat`.
   El instalador no lleva secretos.
3. Arranca el servidor en `http://127.0.0.1:47331` (solo accesible desde esa PC); el
   mismo servidor entrega la web.
4. **Impresión directa**: los tickets van a la impresora elegida en el menú
   *Impresora → Elegir impresora de tickets* (si no se elige, la predeterminada de
   Windows), sin ventana de impresión. Cada hoja es un trabajo aparte, así la térmica
   corta entre hojas. *Imprimir página de prueba* comprueba la impresora.
5. Si algo falla muestra Reintentar, Cambiar conexión y el registro de errores
   (`%APPDATA%\OptiSystem Escritorio\logs\servidor.log`).

Menú (tecla Alt): Ver, Impresora y Sistema (cambiar conexión, actualizaciones, registro).

## Actualizar el código de la app

```
npm run sincronizar   # copia ../optical-back y ../optical-front a back/ y front/
npm run instalar      # dependencias de la app, la web y el servidor
npm run dev           # compila la web y abre la app sin empaquetar
npm run dist          # instalador local en release/
```

Luego `git push` a `main`: GitHub publica la versión nueva y las PCs se actualizan solas.

## Actualización automática

1. Cada push a `main` ejecuta `.github/workflows/release.yml`: compila y publica un
   Release con el instalador. La versión sale de `scripts/version.cjs` (última etiqueta
   `vX.Y.Z` + 1; para un salto grande se cambia `version` en `package.json`).
2. La app busca versiones nuevas a los 15 s de abrir, cada 4 horas y al volver de
   suspensión (también en Sistema → Buscar actualizaciones). Descarga en segundo plano
   y pregunta "Reiniciar ahora" o "Al cerrar".
3. Registro: `%APPDATA%\OptiSystem Escritorio\logs\actualizaciones.log`.

El repositorio debe ser **público** para que las PCs vean los Releases sin token.
