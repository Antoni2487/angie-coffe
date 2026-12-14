# Arquitectura

## Visión general

```
 [Celular cliente] ──QR──▶ Angular (Vercel) ──HTTPS/JSON──▶ ASP.NET Core API (Render) ──▶ PostgreSQL (Supabase)
 [Tablet/PC staff] ───────▶ Angular /staff  ──JWT────────▶        └ polling 10 s
```

- **SPA única** en Angular con dos zonas: cliente (`/m/...`, pública) y personal (`/staff/...`, protegida con guard + JWT).
- **API REST** sin estado. El total de cada pedido se calcula siempre en el servidor con los precios de la BD; el cliente solo envía `productoId` y `cantidad`.
- **Tiempo real** resuelto con polling (10 s en panel, 15 s en seguimiento). Suficiente para el volumen de una cafetería pequeña; SignalR queda en el roadmap.

## Frontend (Angular)

```
frontend/src/app/
├── core/
│   ├── api/            # servicios HTTP (menu, pedidos, staff)
│   ├── i18n/           # TranslationService (signal) + es.json / en.json
│   ├── auth/           # AuthService, authGuard, authInterceptor
│   └── models/         # interfaces TS de los DTOs
├── cliente/
│   ├── carta/          # /m/:codigo
│   ├── carrito/        # /m/:codigo/carrito
│   └── seguimiento/    # /m/:codigo/pedido/:id  (estado + valoración)
├── staff/
│   ├── login/          # /staff/login
│   ├── pedidos/        # /staff/pedidos
│   ├── metricas/       # /staff/metricas
│   └── qr/             # /staff/qr  (imprimir QRs)
└── shared/             # componentes UI reutilizables
```

**Decisiones**
- **Estado del carrito** en un `CartStore` con signals, persistido en `sessionStorage` por mesa.
- **i18n propio** con un servicio de signals y JSON en vez de `@angular/localize`, para cambiar idioma en caliente sin builds separados. Los nombres de productos vienen en ambos idiomas desde la API.
- **QR** generados en el front con `angularx-qrcode` en `/staff/qr`, con vista lista para imprimir.
- Rutas cliente y staff con **lazy loading**: el cliente no descarga el panel.

## Backend (ASP.NET Core Minimal API)

```
backend/
├── Domain/          # entidades + enum EstadoPedido
├── Data/            # AppDbContext, configuraciones, Seed, Migrations
├── Contracts/       # DTOs request/response
├── Services/        # PedidoService (crear pedido, transiciones de estado), MetricasService
├── Endpoints/       # MenuEndpoints, PedidoEndpoints, StaffEndpoints, AuthEndpoints
└── Program.cs       # DI, CORS, JWT, rate limiting, mapeo de grupos
```

**Decisiones**
- Endpoints agrupados con `MapGroup("/api")` y `MapGroup("/api/staff").RequireAuthorization()`.
- Lógica de negocio en `Services`, no en los endpoints.
- **Rate limiting** en `POST /api/pedidos`: 30 pedidos/min por IP (configurable con `RateLimit__PedidosPorMinuto`). Todas las mesas comparten la IP pública del Wi-Fi del local, por eso el límite no es por celular.
- **CORS** restringido al dominio del frontend.
- Usuario de personal único configurado por variables de entorno (hash de contraseña). Multiusuario queda en roadmap.

## Modelo de datos

```
Mesa (1) ───< Pedido (1) ───< PedidoDetalle >─── (1) Producto >─── (1) Categoria
                 │
                 └──(0..1) Valoracion
```

| Entidad | Campos principales |
|---|---|
| **Mesa** | `Id`, `Numero`, `Codigo` (token único del QR), `Activa` |
| **Categoria** | `Id`, `NombreEs`, `NombreEn`, `Orden` |
| **Producto** | `Id`, `CategoriaId`, `NombreEs`, `NombreEn`, `DescripcionEs`, `DescripcionEn`, `Precio` (decimal 10,2), `ImagenUrl`, `Disponible` |
| **Pedido** | `Id`, `MesaId`, `Estado`, `Total`, `Nota`, `Idioma`, `TokenSeguimiento`, `CreadoEn`, `ActualizadoEn` |
| **PedidoDetalle** | `Id`, `PedidoId`, `ProductoId`, `Cantidad`, `PrecioUnitario` (snapshot), `Subtotal` |
| **Valoracion** | `Id`, `PedidoId` (único), `Puntaje` (1–5), `Comentario`, `CreadoEn` |

`PrecioUnitario` se guarda como snapshot para que cambiar un precio no altere pedidos pasados.

## Máquina de estados del pedido

```
Pendiente ──▶ EnPreparacion ──▶ Listo ──▶ Entregado
    │               │
    └──▶ Cancelado ◀┘
```

Transiciones no válidas devuelven `409 Conflict`. La validación vive en `PedidoService`.

## API

### Pública

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/mesas/{codigo}` | Valida el QR y devuelve el número de mesa. `404` si no existe o está inactiva |
| GET | `/api/menu` | Categorías con productos disponibles (ambos idiomas) |
| POST | `/api/pedidos` | Crea un pedido |
| GET | `/api/pedidos/{id}/estado?token=` | Estado actual del pedido |
| POST | `/api/pedidos/{id}/valoracion` | Registra la valoración (una por pedido) |

**POST `/api/pedidos`**
```json
{
  "codigoMesa": "k7f2q9",
  "idioma": "es",
  "nota": "Capuccino sin azúcar",
  "items": [
    { "productoId": 3, "cantidad": 2 },
    { "productoId": 11, "cantidad": 1 }
  ]
}
```
Respuesta `201`
```json
{ "id": 128, "mesa": 4, "estado": "Pendiente", "total": 24.00, "tokenSeguimiento": "b1c9..." }
```
Errores: `400` (items vacíos, cantidad ≤ 0 o > 20), `404` (mesa), `422` (producto inexistente o agotado), `429` (rate limit).

**POST `/api/pedidos/{id}/valoracion`**
```json
{ "token": "b1c9...", "puntaje": 5, "comentario": "Rápido y fácil" }
```

**POST `/api/pedidos/{id}/cancelar`** `{ "token": "b1c9..." }` → `200` con el estado. Solo mientras el pedido está `Pendiente`; si no, `409 no_cancelable`.

**POST `/api/pedidos/{id}/cuenta`** `{ "token": "b1c9...", "metodoPago": "Yape" }` (`Yape`, `Plin`, `Efectivo` o `Transferencia`) → `200` con el estado, que trae `cuenta: { metodoPago, solicitadaEn, atendida }`. Pedirla otra vez antes de que la atiendan solo cambia el método. Errores: `400 metodo_pago_invalido`, `409 pedido_cancelado`, `409 cuenta_atendida`. El pago se hace en el local; la app solo avisa.

### Personal (requiere `Authorization: Bearer <jwt>`)

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/auth/login` | `{ usuario, password }` → `{ token, expiraEn }` |
| GET | `/api/staff/pedidos?estado=activos` | Pedidos no entregados ni cancelados, del más antiguo al más nuevo |
| PATCH | `/api/staff/pedidos/{id}/estado` | `{ "estado": "EnPreparacion" }` |
| PATCH | `/api/staff/productos/{id}/disponibilidad` | `{ "disponible": false }` |
| GET | `/api/staff/cuentas` | Cuentas pedidas y no atendidas, en orden de llegada: `{ pedidoId, mesa, metodoPago, total, solicitadaEn }` |
| POST | `/api/staff/pedidos/{id}/cuenta/atendida` | Marca la cuenta como atendida (`404` si no hay una pendiente) |
| GET | `/api/staff/carta` | Categorías en orden con todos sus productos (incluye agotados) |
| POST / PUT | `/api/staff/categorias`, `/api/staff/categorias/{id}` | `{ nombreEs, nombreEn? }`; sin `nombreEn` se usa el español |
| DELETE | `/api/staff/categorias/{id}` | `409 categoria_con_productos` si aún tiene productos |
| PUT | `/api/staff/categorias/orden` | `{ "ids": [3, 1, 2] }` con todas las categorías |
| POST / PUT | `/api/staff/productos`, `/api/staff/productos/{id}` | `{ categoriaId, nombreEs, nombreEn?, descripcionEs?, descripcionEn?, precio, disponible }` |
| DELETE | `/api/staff/productos/{id}` | Archiva: sale de la carta, pero los pedidos y métricas pasados lo conservan |
| GET | `/api/staff/mesas` | Mesas con su link de QR |
| GET | `/api/staff/metricas?desde=&hasta=` | Totales, ticket promedio, puntaje promedio, top productos, pedidos por hora |
| GET | `/api/staff/export/pedidos.csv` | Pedidos con detalle y valoración |

**GET `/api/staff/metricas`**
```json
{
  "totalPedidos": 42,
  "ventasTotales": 715.50,
  "ticketPromedio": 17.04,
  "puntajePromedio": 4.6,
  "totalValoraciones": 31,
  "topProductos": [{ "nombre": "Capuccino", "cantidad": 27 }],
  "pedidosPorHora": [{ "hora": 9, "cantidad": 8 }]
}
```

## Seguridad

- Token aleatorio por mesa en el QR (no se puede pedir para otra mesa cambiando un número).
- Token de seguimiento por pedido: solo quien lo hizo ve su estado y puede valorarlo.
- Total calculado en servidor; nunca se confía en precios del cliente.
- JWT con expiración corta para el panel; HTTPS en todos los entornos desplegados.
- Rate limiting en creación de pedidos.
