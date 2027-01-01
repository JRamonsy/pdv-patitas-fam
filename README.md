# Patitas FAM | Punto de venta e inventario

Aplicación web full stack para una tienda familiar de alimentos y accesorios para mascotas en San Luis Potosí, México. Centraliza las ventas, el inventario y las ganancias de dos sucursales, con acceso diferenciado para vendedores y administrador.

El proyecto busca resolver un problema real del comercio minorista: registrar ventas de productos por pieza y a granel, mantener existencias independientes por sucursal y ofrecer un catálogo público sin mostrar información interna del negocio.

## Funcionalidades implementadas

- **Punto de venta:** búsqueda y filtros de productos, carrito, precios por pieza o kilogramo y registro de ventas.
- **Inventario:** consulta de existencias por sucursal; alta, edición, desactivación y reactivación de productos por el administrador.
- **Ganancias:** consulta de ingresos, costos, utilidades e historial de ventas por periodo y sucursal; vista consolidada para el administrador.
- **Cancelación de ventas:** conserva el historial y el motivo de cancelación, repone las existencias correspondientes y excluye la venta cancelada de los totales.
- **Acceso por roles:** autenticación, sesiones persistentes y autorización por sucursal. El administrador puede configurar permisos de cancelación para vendedores.
- **Sitio público:** página de presentación del negocio y catálogo con búsqueda, filtros, imágenes y disponibilidad.

### Catálogo público

El catálogo consulta los productos activos de **Tercera Grande** directamente desde la base de datos del PDV. No es una tienda con pagos en línea. La respuesta pública muestra nombre, imagen, categoría, presentación y estado de disponibilidad, sin exponer cantidades exactas de inventario, precios, costos ni ventas.

La disponibilidad de Julián Carrillo aún no forma parte del catálogo público.

## Tecnologías

| Capa | Tecnología |
| --- | --- |
| Frontend y backend | Next.js 16 (App Router), React 19, JavaScript |
| Interfaz | Tailwind CSS 4 |
| Datos | PostgreSQL, Prisma ORM 7 y adaptador `@prisma/adapter-pg` |
| Autenticación | Sesiones persistentes y contraseñas con bcrypt |
| Infraestructura del proyecto | Neon, Vercel y GitHub |

## Arquitectura

La aplicación reúne el área pública y el PDV privado, manteniendo separados los datos que cada tipo de usuario puede consultar.

```mermaid
flowchart TD
    A[Visitante] --> B[Inicio y catálogo público]
    B --> C[API de catálogo]
    C --> D[Prisma / PostgreSQL]
    E[Vendedor o administrador] --> F[Login y sesión]
    F --> G[PDV, inventario y reportes]
    G --> H[API privada: autorización por rol y sucursal]
    H --> D
```

Decisiones técnicas destacadas:

- Las ventas y los productos se relacionan con una sucursal; el servidor verifica los permisos antes de acceder a información privada.
- El registro de una venta y la actualización de existencias se ejecutan en una transacción. La operación de cancelación comprueba que la venta siga activa antes de reponer inventario.
- El catálogo utiliza una respuesta pública acotada, no una copia del registro interno de productos.
- El modelo incluye productos, sucursales, ventas, partidas, usuarios, sesiones y registros de actividad.

## Rutas principales

| Ruta | Acceso | Descripción |
| --- | --- | --- |
| `/` | Público | Presentación de Patitas FAM |
| `/catalogo` | Público | Catálogo y disponibilidad |
| `/login` | Público | Inicio de sesión |
| `/pdv` | Autenticado | Caja y registro de ventas |
| `/productos` | Autenticado | Inventario |
| `/ganancias` | Autenticado | Historial y reportes |
| `/admin` | Administrador | Gestión y permisos por sucursal |

## Desarrollo local

Requisitos: Node.js (se recomienda la versión 24 utilizada en las pruebas del entorno en la nube), npm y una base PostgreSQL **independiente de producción**.

1. Clonar el repositorio:

   ```bash
   git clone https://github.com/JRamonsy/pdv-patitas-fam.git
   cd pdv-patitas-fam
   ```

2. Crear un archivo `.env` en la raíz con una conexión de pruebas. Ejemplo ficticio:

   ```dotenv
   DATABASE_URL=postgresql://usuario:contrasena@localhost:5432/patitas_demo
   ```

3. Instalar dependencias y preparar el esquema en la base de pruebas vacía:

   ```bash
   npm ci
   npx prisma validate
   npx prisma migrate deploy
   npm run seed:auth
   npm run dev
   ```

4. Abrir [http://localhost:3000](http://localhost:3000). El script de inicialización crea cuentas de prueba si no existen; conserva las credenciales generadas de forma privada.

**Importante:** no uses la conexión de la base real para inicialización, migraciones o pruebas. Nunca subas archivos de entorno, credenciales ni información de clientes al repositorio.

### Verificaciones de desarrollo

```bash
npm run lint
npx prisma validate
npm run build
```

El repositorio todavía no cuenta con una suite independiente de pruebas automatizadas. Para validar el flujo de caja se requiere una base de pruebas y datos ficticios.

## Evolución del proyecto

- Completar la información pública de las sucursales y ampliar el catálogo cuando corresponda.
- Incorporar asistentes de IA diferenciados: búsqueda y disponibilidad para clientes; consultas de inventario y ventas según permisos para el personal.
- Explorar una integración MCP reutilizable con otros sistemas de punto de venta.

La integración de IA y MCP corresponde a trabajo futuro, no a funcionalidades de producción verificadas.

## Autor

**Ramón Salas** · Ingeniero Industrial y desarrollador web.

Proyecto orientado a aplicar desarrollo full stack y automatización a problemas reales de negocios.
