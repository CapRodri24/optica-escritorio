
## Objetivo
Eliminar los 3 planes (Básico / Intermedio / Avanzado) y dejar **un único plan** con roles: Administrador, Vendedor y Medidor. El Administrador puede tener múltiples tiendas y decidir a qué tienda pertenece cada usuario que crea. Spider ya no cambia planes pero puede añadir tiendas a un administrador existente.

## Decisiones clave
- **Rol "Super Admin" se elimina.** El Administrador pasa a ser el dueño y puede gestionar 1..N tiendas. Cuando tiene más de una, aparece el selector de tienda en el topbar (el que hoy solo veía Super Admin).
- **Sin restricciones por plan.** Todos los roles ven todos los módulos permitidos por su rol. `getRestrictedRoutes` devuelve `[]` siempre; `PlanTipo` desaparece.
- **Usuarios:** al crear un usuario, el Admin elige la tienda entre las suyas (si solo tiene una, se asigna automáticamente).
- **Configuración → "Mis tiendas":** lista las tiendas del admin, botón "Solicitar nueva tienda" que abre un formulario (nombre + ubicación) y muestra toast "Solicitud enviada" (mock). Se quitan por completo las secciones "Plan actual", "Cambiar plan" y "Usuarios adicionales del plan".
- **Login:** se simplifican los usuarios de prueba a un set único (1 admin con 2 tiendas, 1 vendedor, 1 medidor, spider).
- **CrearTienda (wizard desde login):** se elimina el paso 3 "Seleccionar Plan"; queda un wizard de 2 pasos (responsable + datos de tienda).
- **Spider Admin Dashboard:** se quita distribución/cambio de plan. Se añade acción "Añadir tienda" por administrador que abre un diálogo (nombre + ubicación) y agrega la tienda a ese admin (mock).

## Archivos a modificar
- `src/context/AuthContext.tsx` — quitar `PlanTipo` y `Super Admin`; el `User` gana `tiendaIds: string[]` para el admin; simplificar mock users; `getRestrictedRoutes` → `[]`.
- `src/context/StoreContext.tsx` — filtrar `TIENDAS` visibles según las tiendas del usuario logueado (nuevo hook/derivación).
- `src/pages/Login.tsx` — nueva lista corta de credenciales de prueba.
- `src/pages/CrearTienda.tsx` — wizard de 2 pasos, sin plan.
- `src/pages/Configuracion.tsx` — reemplazar bloque de plan por "Mis tiendas" + "Solicitar nueva tienda".
- `src/pages/UsersPage.tsx` — selector de tienda al crear usuario, filtrado por tiendas del admin (o todas si spider).
- `src/pages/SpiderAdminDashboard.tsx` — quitar UI de planes; añadir botón "Añadir tienda" por fila.
- `src/pages/Dashboard.tsx` — quitar badge "Plan X".
- `src/components/AppLayout.tsx` + `src/App.tsx` — quitar checks de plan; mostrar selector de tienda cuando el admin tiene >1 tienda.

## Alcance UI, no negocio
Todo sigue siendo mock data (respeta la memoria del proyecto). No se toca la lógica de ventas/inventario/entregas.

## Fuera de alcance (te lo confirmo por si lo quieres)
- Migrar el rol Super Admin de las cuentas existentes: lo elimino y consolido en Administrador.
- Persistir tiendas creadas por spider entre recargas (sigue siendo estado en memoria).

¿Procedo con este plan?
