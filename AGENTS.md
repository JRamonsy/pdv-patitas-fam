<!-- BEGIN:nextjs-agent-rules -->
# Este NO es el Next.js que conoces

Esta version contiene cambios incompatibles: las API, convenciones y estructura de archivos pueden diferir de tus datos de entrenamiento. Lee la guia correspondiente en `node_modules/next/dist/docs/` antes de escribir codigo y respeta los avisos de obsolescencia.
<!-- END:nextjs-agent-rules -->

## Preparacion y verificacion

- Usa npm; `package-lock.json` es el archivo de bloqueo. Instala con `npm ci`.
- Define una cadena de conexion de PostgreSQL en el `.env` ignorado como `DATABASE_URL`. La requieren tanto Prisma CLI (`prisma.config.ts`) como el adaptador en ejecucion (`src/lib/prisma.js`).
- `src/generated/prisma/` esta ignorado. Ejecuta `npx prisma generate` despues de un checkout limpio y cada vez que cambie `prisma/schema.prisma`; nunca edites archivos generados.
- `npm run seed:auth` crea las tres cuentas iniciales solo si no existen y muestra sus contraseñas una vez. Puede recibir `ADMIN_INITIAL_PASSWORD`, `JULIAN_INITIAL_PASSWORD` y `TERCERA_INITIAL_PASSWORD`; nunca guardes credenciales en Git.
- Ejecuta `npm run dev`, `npm run build`, `npm run lint` y `npx prisma validate` desde la raiz. No hay scripts de pruebas ni de comprobacion de tipos independientes.
- Estado actual: `npm run build`, `npm run lint` y `npx prisma validate` pasan.

## Mapa de la aplicacion

- Ignora las rutas y la descripcion funcional del README inicial; los puntos de entrada reales de App Router estan en `src/app/` y usan `.jsx`.
- `/login` es publico. Las paginas protegidas viven en `src/app/(app)/`: `/` vende, `/productos` administra inventario, `/ganancias` consulta/cancela ventas y `/admin` agrega la vista global.
- `src/app/api/products/route.js` contiene el CRUD de productos con eliminacion logica; la reactivacion esta en `products/reactivate/route.js`.
- Productos y ventas siempre pertenecen a un `Store`. Los vendedores solo acceden a la sucursal de su sesion; un `storeId` enviado por ellos se ignora. El administrador puede elegir sucursal mediante `?storeId=`.
- `src/lib/auth.js` implementa sesiones opacas persistidas en PostgreSQL. Cada manejador debe usar `requireUser`, `requireAdmin` y `resolveStore`; proteger solo la interfaz no es suficiente.
- `src/app/api/sales/route.js` descuenta existencias al vender y las repone al cancelar. Las ventas libres tienen `productId` nulo y no afectan inventario. `api/admin/reset` es exclusivamente administrativo.
- `ActivityLog` registra accesos, ventas, cambios de productos, credenciales y reinicios. No incluyas contraseñas ni tokens en `details`.
- Los modelos y migraciones de Prisma estan en `prisma/`. El cliente personalizado de Prisma 7 usa `@prisma/adapter-pg` y se importa desde `@/generated/prisma/client`, no desde `@prisma/client`.

## Convenciones del repositorio

- `@/*` apunta a `src/*` mediante `jsconfig.json`.
- Tailwind CSS 4 se carga con `@import "tailwindcss"` en `src/app/globals.css`; no existe un archivo de configuracion de Tailwind.
- React Compiler esta habilitado en `next.config.mjs`.
- Los valores de `sellType` son las cadenas `accessory`, `bulk` o `kg`; los productos por kilogramo usan `pricePerKg` y los demas usan `price`.
