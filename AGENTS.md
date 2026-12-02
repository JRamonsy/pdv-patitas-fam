
## Contexto y objetivo

pdv-patitas-fam es una app la cual funciona como un punto de venta para las 2 sucursales de negocio de Patitas FAM, incluyendo un usuario administrador que ve la informacion general de las 2 sucursales.

El objetivo de esta versión es mejorar el diseño y la claridad de toda la app, para su facil uso de los usuarios, asi ellos puedan realizar ventas faciles, información de productos, así como datos importantes sobre las ganancias de cada sucursal independiente y general.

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
- `/ganancias` abre en el mes actual y permite consultar meses anteriores. Para vendedores y para un admin con `?storeId=`, `GET /api/sales` conserva la respuesta como arreglo de ventas de una sola sucursal. Solo el admin global usa `?allStores=1` y recibe `{ sales, stores, totals }`; vendedores que intenten usarlo reciben `403`.
- La vista global de `/ganancias` muestra el total general, tarjetas e historiales separados por sucursal. La cancelacion envia el `storeId` de la venta; el reinicio de historial solo aparece en la vista administrativa de una sucursal, nunca en la global.
- `/productos` usa un modal con portal tanto para crear como para editar. La tarjeta "Inversion activa" suma el costo registrado de cada producto activo una sola vez; no multiplica costo por existencias.
- `/` confirma cada producto agregado con un mensaje temporal, una marca sobre la tarjeta y una animacion en la canasta. Un producto por kilogramo que ya esta en la canasta no se duplica: se indica que sus kilogramos deben ajustarse en la canasta. El servidor sigue siendo la autoridad final para validar existencias.
- Solo el administrador puede enviar `saleDate` al crear una venta para registrar operaciones pasadas. La interfaz lo convierte a ISO y el API rechaza fechas futuras o cualquier intento de un vendedor con `403`.
- Cada `Store` controla `sellerCanCancelSales`; el administrador siempre puede cancelar y decide por sucursal si los vendedores pueden hacerlo. Toda cancelacion exige `cancellationReason`, guarda `cancelledAt`, muestra el motivo en el historial y lo registra en `ActivityLog`.
- `ActivityLog` registra accesos, ventas, cambios de productos, credenciales y reinicios. No incluyas contraseñas ni tokens en `details`.
- Los modelos y migraciones de Prisma estan en `prisma/`. El cliente personalizado de Prisma 7 usa `@prisma/adapter-pg` y se importa desde `@/generated/prisma/client`, no desde `@prisma/client`.

## Convenciones del repositorio

- `@/*` apunta a `src/*` mediante `jsconfig.json`.
- Tailwind CSS 4 se carga con `@import "tailwindcss"` en `src/app/globals.css`; no existe un archivo de configuracion de Tailwind.
- El logo visible es `public/huella-logo-patitas-fam.png` y se renderiza con `next/image` en `Navbar` y `/login`. Conserva esa fuente de imagen al modificar la identidad visual.
- Las animaciones compartidas de confirmacion del carrito viven en `src/app/globals.css` e incluyen una alternativa mediante `prefers-reduced-motion`.
- React Compiler esta habilitado en `next.config.mjs`.
- Respeta las reglas de pureza del React Compiler: no uses valores impuros como `Date.now()` durante render; para secuencias de interaccion usa estado o referencias actualizadas desde manejadores de eventos.
- Los valores de `sellType` para productos son `accessory`, `bulk`, `kg`, `health` o `habitat`; los productos por kilogramo usan `pricePerKg` y los demas usan `price`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
