## Contexto y objetivo

`pdv-patitas-fam` es el punto de venta de las dos sucursales de Patitas FAM. Incluye vendedores limitados a su propia sucursal y un usuario administrador con acceso a la información y operación general.

El objetivo de esta versión es facilitar ventas rápidas, mantener inventarios separados y presentar con claridad productos, costos, ingresos y ganancias por sucursal y de forma global.

<!-- BEGIN:nextjs-agent-rules -->
# Este NO es el Next.js que conoces

Esta versión contiene cambios incompatibles: las API, convenciones y estructura de archivos pueden diferir de tus datos de entrenamiento. Lee la guía correspondiente en `node_modules/next/dist/docs/` antes de escribir código y respeta los avisos de obsolescencia.

Este bloque es administrado por `next dev`. Conserva los marcadores para evitar que las instrucciones sean agregadas nuevamente en inglés.
<!-- END:nextjs-agent-rules -->

## Preparación y verificación

- Usa npm; `package-lock.json` es el archivo de bloqueo. Instala dependencias con `npm ci`.
- Define una cadena de conexión de PostgreSQL en el `.env` ignorado como `DATABASE_URL`. La requieren Prisma CLI (`prisma.config.ts`) y el adaptador en ejecución (`src/lib/prisma.js`).
- `src/generated/prisma/` está ignorado. Ejecuta `npx prisma generate` después de un checkout limpio y cada vez que cambie `prisma/schema.prisma`; nunca edites archivos generados.
- Cuando cambie el modelo de datos, crea una migración en `prisma/migrations/`, aplícala y valida su estado. No uses sincronizaciones destructivas del esquema.
- `npm run seed:auth` crea las tres cuentas iniciales solo si no existen y muestra sus contraseñas una vez. Puede recibir `ADMIN_INITIAL_PASSWORD`, `JULIAN_INITIAL_PASSWORD` y `TERCERA_INITIAL_PASSWORD`; nunca guardes credenciales en Git.
- Ejecuta `npm run dev`, `npm run build`, `npm run lint`, `npx prisma validate` y, cuando corresponda, `npx prisma migrate status` desde la raíz.
- No hay scripts de pruebas ni de comprobación de tipos independientes.
- Estado verificado: `npm run build`, `npm run lint`, `npx prisma validate` y `npx prisma migrate status` pasan.

## Mapa de la aplicación

- Ignora las rutas y la descripción funcional del README inicial; los puntos de entrada reales de App Router están en `src/app/` y usan `.jsx`.
- `/login` es público. Las páginas protegidas viven en `src/app/(app)/`: `/` vende, `/productos` administra inventario, `/ganancias` consulta y cancela ventas, y `/admin` contiene la vista global.
- `src/app/api/products/route.js` contiene el CRUD de productos con eliminación lógica; la reactivación está en `products/reactivate/route.js`.
- Productos y ventas siempre pertenecen a un `Store`. Los vendedores solo acceden a la sucursal de su sesión; un `storeId` enviado por ellos se ignora. El administrador puede elegir sucursal mediante `?storeId=`.
- `src/lib/auth.js` implementa sesiones opacas persistidas en PostgreSQL. Cada manejador debe usar `requireUser`, `requireAdmin` y `resolveStore`; proteger solo la interfaz no es suficiente.
- Los modelos y migraciones de Prisma están en `prisma/`. El cliente personalizado de Prisma 7 usa `@prisma/adapter-pg` y se importa desde `@/generated/prisma/client`, no desde `@prisma/client`.

## Ventas y carrito

- `src/app/api/sales/route.js` descuenta existencias al vender y las repone al cancelar. El servidor siempre es la autoridad final para validar existencias.
- Las ventas libres tienen `productId` nulo y no afectan inventario.
- `/` confirma cada producto agregado con un mensaje temporal, una marca sobre la tarjeta y una animación en la canasta.
- Un producto por kilogramo que ya está en la canasta no se duplica; la interfaz indica que sus kilogramos deben ajustarse en la canasta.
- Solo el administrador puede enviar `saleDate` al crear una venta para registrar operaciones pasadas. La interfaz convierte la fecha a ISO y el API rechaza fechas futuras o intentos de vendedores con `403`.
- Los valores de `sellType` para productos son `accessory`, `bulk`, `kg`, `health` o `habitat`. Los productos por kilogramo usan `pricePerKg`; los demás usan `price` y se venden por pieza.

## Cancelaciones y permisos

- El administrador siempre puede cancelar ventas.
- Cada `Store` controla `sellerCanCancelSales`; desde `/admin` se habilita o deshabilita por sucursal el permiso de cancelación para vendedores.
- El permiso se valida nuevamente en `PUT /api/sales`; ocultar el botón en la interfaz no sustituye la autorización del servidor.
- Toda cancelación exige un `cancellationReason` no vacío de hasta 300 caracteres y guarda `cancelledAt`.
- Una cancelación conserva la venta en el historial con estado `cancelled`, excluye sus importes de los totales y repone existencias una sola vez.
- El motivo y la fecha se muestran en `/ganancias`; el motivo también queda en `ActivityLog`.
- `api/admin/reset` es exclusivamente administrativo. El reinicio completo del historial solo aparece en la vista administrativa de una sucursal y no modifica productos ni existencias.

## Ganancias y administración

- `/ganancias` abre en el mes actual y permite consultar meses anteriores.
- El historial de `/ganancias` muestra listas compactas con 15 ventas por página y por sucursal. Cada fila se despliega para consultar productos, detalles de cancelación y la acción de cancelar según los permisos.
- Los filtros del historial se combinan por estado y nombre de producto; el administrador global también puede filtrar por sucursal. Limpiarlos conserva el mes seleccionado y no modifica los totales mensuales.
- Para vendedores y para un administrador con `?storeId=`, `GET /api/sales` conserva la respuesta como arreglo de ventas de una sola sucursal.
- Solo el administrador global usa `?allStores=1` y recibe `{ sales, stores, totals }`; vendedores que lo intenten reciben `403`.
- La vista global muestra total general, tarjetas e historiales separados por sucursal. Al cancelar desde esta vista se envía el `storeId` de la venta.
- `/productos` usa un modal con portal para crear y editar.
- La tarjeta “Inversión activa” suma el costo registrado de cada producto activo una sola vez; no multiplica costo por existencias.
- `ActivityLog` registra accesos, ventas, cancelaciones, permisos, cambios de productos, credenciales y reinicios. Nunca incluyas contraseñas ni tokens en `details`.

## UI y experiencia de uso

- Mantén un diseño minimalista, claro y fácil de entender para que vendedores y administrador completen sus tareas sin capacitación técnica.
- Prioriza la acción principal de cada pantalla y evita agregar controles, textos o tarjetas que no aporten una decisión inmediata.
- Usa jerarquía visual consistente: título, explicación breve, acción principal y contenido. Evita bloques extensos de texto.
- Diseña primero para móvil y confirma después el comportamiento en escritorio. Los botones y controles táctiles deben tener un tamaño cómodo.
- Conserva la identidad actual: fondo cálido, texto oscuro, naranja para acciones principales, verde para estados positivos y rojo solo para acciones destructivas o errores.
- El logo visible es `public/huella-logo-patitas-fam.png` y se renderiza con `next/image` en `Navbar` y `/login`. Conserva esa fuente de imagen al modificar la identidad visual.
- Mantén etiquetas y mensajes en español, con instrucciones breves y específicas.
- Toda acción importante debe ofrecer retroalimentación visible: carga, éxito, error, producto agregado, permiso actualizado o venta cancelada.
- No uses diálogos nativos del navegador (`alert`, `confirm` o `prompt`); utiliza modales de la aplicación. `src/components/ConfirmActionModal.jsx` se comparte para confirmar el vaciado del carrito y el reinicio del historial.
- Las acciones destructivas deben requerir confirmación clara y explicar sus consecuencias.
- Los modales deben tener título, contexto, cierre accesible, acción principal y alternativa para regresar. Bloquea el desplazamiento del fondo mientras estén abiertos.
- No dependas únicamente del color para comunicar estados; combina texto, iconos y etiquetas.
- Conserva navegación por teclado, atributos accesibles y regiones `status` o `alert` según corresponda.
- Las animaciones compartidas viven en `src/app/globals.css` y deben incluir una alternativa mediante `prefers-reduced-motion`.

## Convenciones del repositorio

- `@/*` apunta a `src/*` mediante `jsconfig.json`.
- Tailwind CSS 4 se carga con `@import "tailwindcss"` en `src/app/globals.css`; no existe un archivo de configuración de Tailwind.
- React Compiler está habilitado en `next.config.mjs`.
- Respeta las reglas de pureza del React Compiler: no uses valores impuros como `Date.now()` durante render; para secuencias de interacción usa estado o referencias actualizadas desde manejadores de eventos.
- Mantén los cambios consistentes con los componentes, colores, espaciados y patrones existentes.
