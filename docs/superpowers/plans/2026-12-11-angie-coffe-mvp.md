# Angie Coffe · Pedidos por QR — Plan de implementación

> **Para agentes:** SUB-SKILL REQUERIDO: usar superpowers:subagent-driven-development (recomendado) o superpowers:executing-plans para implementar este plan tarea por tarea. Los pasos usan checkboxes (`- [ ]`).

**Objetivo:** Construir el MVP completo descrito en `README.md` y `docs/` — API ASP.NET Core + SPA Angular — listo para correr en local y desplegar en Vercel/Render/Neon.

**Arquitectura:** API REST sin estado (.NET 10 Minimal API, EF Core + Npgsql) con la lógica en `Services/` y endpoints delgados en `Endpoints/`. SPA Angular con dos zonas lazy: cliente (`/m/...`, pública) y personal (`/staff/...`, JWT). Tiempo real por polling (10 s panel, 15 s seguimiento).

**Stack:** .NET 10 SDK 10.0.405, EF Core 10 + Npgsql, xUnit + `Microsoft.AspNetCore.Mvc.Testing` + Testcontainers.PostgreSql · Angular 22 (`@angular/cli@latest` vía npx; el CLI global es 17 y NO se usa), Tailwind CSS v4, `angularx-qrcode` 22, Vitest (runner por defecto de `ng test`) · PostgreSQL 16 en Docker.

**Spec:** `README.md`, `docs/ARQUITECTURA.md`, `docs/ALCANCE.md`, `docs/DEPLOY.md`.

## Restricciones globales

- Rutas, nombres de campos JSON, códigos HTTP y variables de entorno: exactamente los de `docs/ARQUITECTURA.md` y `docs/DEPLOY.md` (JSON en camelCase; enums como string: `"Pendiente"`, `"EnPreparacion"`, `"Listo"`, `"Entregado"`, `"Cancelado"`).
- Backend en `http://localhost:5080`; frontend en `http://localhost:4200`; ensamblado `AngieCoffe.Api.dll`; `AngieCoffe.Api.csproj` en la raíz de `backend/` (para que `cd backend && dotnet run` y el Dockerfile de DEPLOY.md funcionen tal cual).
- El total y los precios se calculan SIEMPRE en el servidor; `PrecioUnitario` es snapshot.
- Fechas guardadas en UTC (`timestamptz`); agrupaciones y filtros por día/hora en la zona `Negocio:ZonaHoraria` (por defecto `America/Lima`).
- Moneda: soles, mostrada como `S/ 12.50`.
- Límites: cantidad por ítem 1–20, nota ≤ 200 caracteres, comentario ≤ 500, puntaje 1–5, rate limit `POST /api/pedidos` = 5/min por IP (configurable con `RateLimit:PedidosPorMinuto`), login = 10/min por IP.
- Seed: 6 mesas, 4 categorías, 16 productos, solo si las tablas están vacías. Usuario dev `angie` / contraseña `angie123` (hash en `appsettings.Development.json`).
- Contraseña del personal: solo hash (`PasswordHasher<object>` de ASP.NET Core Identity). `dotnet run -- hash-password <clave>` imprime un hash.
- Desarrollo: CORS abierto; producción: solo `Cors:Origen`.
- Commits pequeños por tarea, mensaje en inglés convencional (`feat:`, `test:`…).

## Decisiones añadidas a la spec (huecos detectados)

- `GET /api/staff/productos` (no estaba en la tabla): el panel necesita listar todos los productos para marcar agotados.
- La respuesta de `GET /api/pedidos/{id}/estado` incluye las líneas del pedido y `valorado`, para que el seguimiento muestre el detalle.
- Valorar solo se permite con el pedido en `Listo` o `Entregado` (si no: `409 pedido_no_valorable`); segunda valoración: `409 ya_valorado`.
- Token inválido o ausente en estado/valoración → `404` (no revela si el pedido existe).
- Errores con cuerpo `{ "codigo": string, "mensaje": string, "productoId"?: number }`.
- Concurrencia: `Pedido` usa `xmin` como token de concurrencia; si dos tablets cambian el mismo pedido, la segunda recibe `409 transicion_invalida`.
- En desarrollo, `apiUrl` y `publicUrl` del front se derivan de `location.hostname`, para que el link del QR funcione desde un celular en la misma red (`ng serve --host 0.0.0.0`).
- El link de seguimiento es `/m/:codigo/pedido/:id?t=<tokenSeguimiento>` (sobrevive a recargas).
- CSV: una fila por pedido, UTF-8 con BOM, separador `,`, celdas que empiezan con `= + - @` se prefijan con `'`.

## Review Focus

1. **Mismo producto repetido en `items`** → se suman las cantidades; si la suma pasa de 20 → `400 cantidad_invalida`. (Test en Tarea 3.)
2. **Producto agotado mientras estaba en el carrito** → `422 producto_no_disponible` con `productoId`; el carrito marca ese ítem y no se pierde el resto. (Tests en Tarea 3 y Tarea 8.)
3. **Token de seguimiento ajeno o vacío** → `404`, nunca el pedido de otro. (Test en Tarea 4.)
4. **Comentario malicioso en el CSV** (`=HYPERLINK(...)`) → la celda sale como `'=HYPERLINK(...)`. (Test en Tarea 6.)
5. **Pedido a las 23:30 hora Lima** (04:30 UTC del día siguiente) → cuenta en el día local y en `hora: 23`. (Test en Tarea 6.)

---

## Estructura de archivos

```
.gitignore · docker-compose.yml · README.md
backend/
  AngieCoffe.Api.csproj          (excluye Tests/** de la compilación)
  Program.cs                     DI, CORS, JWT, rate limiting, ForwardedHeaders, grupos, comando hash-password
  appsettings.json · appsettings.Development.json · Properties/launchSettings.json (5080)
  Dockerfile · .dockerignore · .config/dotnet-tools.json (dotnet-ef)
  Domain/       Mesa.cs Categoria.cs Producto.cs Pedido.cs PedidoDetalle.cs Valoracion.cs EstadoPedido.cs
  Data/         AppDbContext.cs  Seed.cs  Migrations/
  Contracts/    PublicoDtos.cs  StaffDtos.cs  ErrorApi.cs
  Services/     PedidoService.cs  TransicionesPedido.cs  MetricasService.cs  CsvExporter.cs  TokenService.cs  Hora.cs
  Endpoints/    MenuEndpoints.cs  PedidoEndpoints.cs  AuthEndpoints.cs  StaffEndpoints.cs
  Tests/        AngieCoffe.Api.Tests.csproj  ApiFactory.cs (Testcontainers)  *Tests.cs
frontend/   (ng new, ver Tarea 7)
  vercel.json
  src/environments/environment.ts · environment.prod.ts
  src/app/core/{api,i18n,auth,models,cart}/  cliente/{carta,carrito,seguimiento}/  staff/{login,pedidos,metricas,qr,layout}/  shared/
```

## Contratos (los usan back y front)

```csharp
public enum EstadoPedido { Pendiente, EnPreparacion, Listo, Entregado, Cancelado }

// Públicos
record MesaPublicaDto(int Numero);
record CategoriaMenuDto(int Id, string NombreEs, string NombreEn, List<ProductoMenuDto> Productos);
record ProductoMenuDto(int Id, string NombreEs, string NombreEn, string? DescripcionEs, string? DescripcionEn, decimal Precio, string? ImagenUrl);
record ItemPedidoRequest(int ProductoId, int Cantidad);
record CrearPedidoRequest(string CodigoMesa, string? Idioma, string? Nota, List<ItemPedidoRequest>? Items);
record PedidoCreadoDto(int Id, int Mesa, EstadoPedido Estado, decimal Total, string TokenSeguimiento);
record LineaPedidoDto(int ProductoId, string NombreEs, string NombreEn, int Cantidad, decimal PrecioUnitario, decimal Subtotal);
record EstadoPedidoDto(int Id, int Mesa, EstadoPedido Estado, decimal Total, string? Nota, DateTime CreadoEn, DateTime ActualizadoEn, List<LineaPedidoDto> Items, bool Valorado);
record ValoracionRequest(string? Token, int Puntaje, string? Comentario);
// Staff
record LoginRequest(string Usuario, string Password);   record LoginResponse(string Token, DateTime ExpiraEn);
record PedidoStaffDto(int Id, int Mesa, EstadoPedido Estado, decimal Total, string? Nota, string Idioma, DateTime CreadoEn, DateTime ActualizadoEn, List<LineaPedidoDto> Items);
record CambiarEstadoRequest(string Estado);   record DisponibilidadRequest(bool Disponible);
record ProductoStaffDto(int Id, string Categoria, string NombreEs, decimal Precio, bool Disponible);
record MesaStaffDto(int Id, int Numero, string Codigo, bool Activa);
record MetricasDto(int TotalPedidos, decimal VentasTotales, decimal TicketPromedio, double? PuntajePromedio, int TotalValoraciones, List<TopProductoDto> TopProductos, List<PedidosHoraDto> PedidosPorHora);
record TopProductoDto(string Nombre, int Cantidad);   record PedidosHoraDto(int Hora, int Cantidad);
// Errores y resultado de servicio
record ErrorApi(int Status, string Codigo, string Mensaje, int? ProductoId = null);
record Resultado<T>(T? Valor, ErrorApi? Error) { bool Ok => Error is null; }   // + helpers Exito(T)/Falla(ErrorApi)
```

Los modelos TS en `frontend/src/app/core/models/` son espejo 1:1 (camelCase, `estado` como union de strings).

---

### Tarea 1: Base de backend — dominio, DbContext, migración, seed y arnés de pruebas

**Archivos:** crear `.gitignore`, `docker-compose.yml`, `backend/AngieCoffe.Api.csproj`, `Program.cs`, `appsettings*.json`, `Properties/launchSettings.json`, `.config/dotnet-tools.json`, `Domain/*`, `Data/AppDbContext.cs`, `Data/Seed.cs`, `Data/Migrations/*`, `Tests/AngieCoffe.Api.Tests.csproj`, `Tests/ApiFactory.cs`, `Tests/SeedTests.cs`.

**Interfaces producidas:** `AppDbContext` con `DbSet` `Mesas, Categorias, Productos, Pedidos, PedidoDetalles, Valoraciones`; `Seed.EjecutarAsync(AppDbContext db)`; `ApiFactory : WebApplicationFactory<Program>, IAsyncLifetime` (levanta `postgres:16-alpine` con Testcontainers, aplica `Migrate()`, sobreescribe `ConnectionStrings:Default`, `Jwt:*`, `Staff:*` y `RateLimit:PedidosPorMinuto=1000`; expone `CrearCliente()` y `CrearScope()`); `public partial class Program {}`.

- [ ] **Paso 1:** `docker-compose.yml` con servicio `db` (`postgres:16-alpine`, db/usuario/clave `angie`, puerto 5432, volumen nombrado). `docker compose up -d`. Esperado: contenedor healthy.
- [ ] **Paso 2:** Crear csproj (`net10.0`, `<Compile Remove="Tests/**" />`, paquetes `Npgsql.EntityFrameworkCore.PostgreSQL`, `Microsoft.EntityFrameworkCore.Design`, `Microsoft.AspNetCore.Authentication.JwtBearer`), `dotnet new tool-manifest` + `dotnet tool install dotnet-ef`. Proyecto de pruebas xUnit en `Tests/` referenciando el API, con `Microsoft.AspNetCore.Mvc.Testing` y `Testcontainers.PostgreSql`.
- [ ] **Paso 3: Test que falla** — `SeedTests`:
  - `Seed_crea_datos_iniciales`: tras arrancar la factory → 6 mesas (números 1–6, todas `Activa`, códigos distintos de 8 caracteres `[a-z0-9]`), 4 categorías, 16 productos, todos `Disponible`.
  - `Seed_es_idempotente`: llamar `Seed.EjecutarAsync` de nuevo → conteos iguales.
- [ ] **Paso 4:** Entidades según la tabla de ARQUITECTURA.md (`Precio`, `Total`, `PrecioUnitario`, `Subtotal` = `numeric(10,2)`; `Mesa.Codigo` único; `Valoracion.PedidoId` único; `Estado` guardado como string; `Pedido.TokenSeguimiento` 32 hex; `uint Version` mapeado a `xmin` como token de concurrencia; `Nota` 200; `Comentario` 500; índice en `Pedido.CreadoEn`). Seed con carta realista de cafetería (Cafés, Bebidas frías, Postres, Salados; 4 productos cada una, nombres y descripciones ES/EN, precios S/ 4.50–16.00). Códigos de mesa con `RandomNumberGenerator`. `Program.cs`: DbContext, `JsonStringEnumConverter`, `app.Services` → seed al iniciar. `dotnet ef migrations add Inicial -o Data/Migrations`; `dotnet ef database update`.
- [ ] **Paso 5:** `dotnet test backend/Tests` → PASS.
- [ ] **Paso 6:** Commit `feat(api): domain model, migrations and seed`.

### Tarea 2: Endpoints públicos de mesa y menú

**Archivos:** `Contracts/PublicoDtos.cs`, `Contracts/ErrorApi.cs`, `Endpoints/MenuEndpoints.cs`, `Tests/MenuTests.cs`.
**Produce:** `MapGroup("/api")` con `GET /mesas/{codigo}` y `GET /menu`; helper `ErrorApi.ToResult()` → `Results.Json(new { codigo, mensaje, productoId }, status)`.

- [ ] **Paso 1: Tests que fallan:** `Mesa_valida_devuelve_numero` (200, `numero` = 1); `Mesa_inexistente_404` (`codigo` = `mesa_no_encontrada`); `Mesa_inactiva_404`; `Menu_ordenado_y_solo_disponibles` (categorías por `Orden`, marcar un producto `Disponible=false` → no aparece; categoría sin productos disponibles se omite).
- [ ] **Paso 2:** Ejecutar → FAIL. **Paso 3:** Implementar. **Paso 4:** PASS. **Paso 5:** Commit `feat(api): public menu and table endpoints`.

### Tarea 3: Crear pedido + rate limiting

**Archivos:** `Services/PedidoService.cs`, `Endpoints/PedidoEndpoints.cs`, `Program.cs` (rate limiter + `ForwardedHeaders`), `Tests/CrearPedidoTests.cs`.
**Produce:** `PedidoService.CrearAsync(CrearPedidoRequest req, CancellationToken ct) : Task<Resultado<PedidoCreadoDto>>`; `POST /api/pedidos` → `201` con `Location: /api/pedidos/{id}/estado`. Política de rate limit `"pedidos"` (ventana fija, partición por `RemoteIpAddress`, rechazo `429`).

- [ ] **Paso 1: Tests que fallan:**
  - `Crea_pedido_y_calcula_total_en_servidor`: 2× producto de S/ 9.00 + 1× S/ 6.00 → `201`, `total` = 24.00, `estado` = `"Pendiente"`, `mesa` correcto, `tokenSeguimiento` de 32 caracteres; en BD `PrecioUnitario` = precio actual.
  - `Snapshot_de_precio`: cambiar el precio del producto después → el `Total` del pedido guardado no cambia.
  - `Items_vacios_400` (`items_vacios`), `Cantidad_cero_400` y `Cantidad_21_400` (`cantidad_invalida`).
  - `Producto_repetido_se_suma`: `[{3,2},{3,3}]` → una línea cantidad 5; `[{3,15},{3,6}]` → `400 cantidad_invalida`.
  - `Mesa_inexistente_404`, `Producto_inexistente_422` y `Producto_agotado_422` (`producto_no_disponible`, `productoId` correcto).
  - `Nota_mayor_a_200_400` (`nota_invalida`); nota en blanco → se guarda `null`; idioma distinto de `"en"` → `"es"`.
  - `Rate_limit_429`: factory con `RateLimit:PedidosPorMinuto=2` → el tercer POST da `429`.
- [ ] **Paso 2:** FAIL. **Paso 3:** Implementar (validar → cargar productos en una consulta → construir pedido con `CreadoEn = ActualizadoEn = DateTime.UtcNow`). **Paso 4:** PASS. **Paso 5:** Commit `feat(api): create order with server-side totals and rate limit`.

### Tarea 4: Seguimiento y valoración públicos

**Archivos:** `PedidoService.cs`, `PedidoEndpoints.cs`, `Tests/SeguimientoTests.cs`.
**Produce:** `ObtenerEstadoAsync(int id, string? token, ct) : Task<Resultado<EstadoPedidoDto>>`; `ValorarAsync(int id, ValoracionRequest req, ct) : Task<Resultado<bool>>`; `GET /api/pedidos/{id}/estado?token=` (200), `POST /api/pedidos/{id}/valoracion` (`204`).

- [ ] **Paso 1: Tests que fallan:** `Estado_con_token_correcto` (200, ítems con nombres ES/EN, `valorado=false`); `Estado_token_ajeno_404` (token de otro pedido), `Estado_sin_token_404`; `Valorar_pedido_listo_204` y luego `valorado=true`; `Valorar_dos_veces_409` (`ya_valorado`); `Valorar_pendiente_409` (`pedido_no_valorable`); `Puntaje_6_400` / `Puntaje_0_400` (`puntaje_invalido`); `Comentario_501_400`; `Valorar_token_incorrecto_404`.
- [ ] **Paso 2–4:** FAIL → implementar → PASS. **Paso 5:** Commit `feat(api): order tracking and rating`.

### Tarea 5: Auth y panel del personal (pedidos, estados, productos, mesas)

**Archivos:** `Services/TokenService.cs`, `Services/TransicionesPedido.cs`, `Endpoints/AuthEndpoints.cs`, `Endpoints/StaffEndpoints.cs`, `Contracts/StaffDtos.cs`, `Program.cs` (JWT, comando `hash-password`), `appsettings.Development.json`, `Tests/TransicionesTests.cs`, `Tests/StaffTests.cs`.
**Produce:** `TransicionesPedido.EsValida(EstadoPedido desde, EstadoPedido hacia) : bool`; `PedidoService.CambiarEstadoAsync(int id, string estado, ct) : Task<Resultado<PedidoStaffDto>>`; `ListarActivosAsync(ct) : Task<List<PedidoStaffDto>>`; `TokenService.Emitir() : LoginResponse`; `ApiFactory.CrearClienteStaffAsync()` (hace login y pone el Bearer).

- [ ] **Paso 1: Tests que fallan:**
  - `TransicionesTests` (Theory): válidas exactamente `Pendiente→EnPreparacion`, `Pendiente→Cancelado`, `EnPreparacion→Listo`, `EnPreparacion→Cancelado`, `Listo→Entregado`; el resto de los 25 pares (incluido mismo estado) → `false`.
  - `Login_correcto` (`angie`/`angie123` → token y `expiraEn` ≈ ahora + `Jwt:ExpiraMinutos`); `Login_incorrecto_401`.
  - `Staff_sin_token_401` para cada ruta `/api/staff/*`.
  - `Activos_excluye_entregados_y_cancelados_orden_ascendente`.
  - `Cambiar_estado_valido_200`, `Transicion_invalida_409` (`transicion_invalida`), `Estado_desconocido_400` (`estado_invalido`), `Pedido_inexistente_404`; `ActualizadoEn` avanza.
  - `Disponibilidad_false_oculta_del_menu`; `Listar_productos_incluye_agotados`; `Mesas_devuelve_6_con_codigo`.
- [ ] **Paso 2–4:** FAIL → implementar (JWT HS256 con `Jwt:Key`/`Jwt:Issuer`, audiencia = issuer; credenciales comparadas con `PasswordHasher<object>.VerifyHashedPassword`; `DbUpdateConcurrencyException` → 409; rate limit `"login"` 10/min) → PASS.
- [ ] **Paso 5:** `dotnet run -- hash-password angie123` imprime un hash y termina sin levantar el servidor. Commit `feat(api): staff auth and order management`.

### Tarea 6: Métricas y exportación CSV

**Archivos:** `Services/Hora.cs`, `Services/MetricasService.cs`, `Services/CsvExporter.cs`, `StaffEndpoints.cs`, `Tests/MetricasTests.cs`, `Tests/CsvTests.cs`.
**Produce:** `Hora.RangoUtc(DateOnly? desde, DateOnly? hasta) : (DateTime inicioUtc, DateTime finUtc)` (por defecto hoy local; `hasta` inclusivo); `MetricasService.CalcularAsync(DateOnly? desde, DateOnly? hasta, ct) : Task<MetricasDto>`; `CsvExporter.Escribir(IEnumerable<FilaCsv>) : string`; `GET /api/staff/metricas`, `GET /api/staff/export/pedidos.csv?desde=&hasta=` (`text/csv; charset=utf-8`, `Content-Disposition: attachment; filename=pedidos-<desde>-<hasta>.csv`).

- [ ] **Paso 1: Tests que fallan:**
  - `Metricas_basicas`: 3 pedidos (S/ 10, 20, 30) + 1 cancelado de S/ 99, 2 valoraciones (4 y 5) → `totalPedidos`=3, `ventasTotales`=60, `ticketPromedio`=20.00, `puntajePromedio`=4.5, `totalValoraciones`=2; `topProductos` ordenado desc, máx. 5, nombre en ES.
  - `Sin_datos`: todo 0, `puntajePromedio` null, listas vacías.
  - `Zona_horaria_Lima`: pedido con `CreadoEn` = 2026-03-11T04:30Z → aparece con `desde=hasta=2026-03-10` y en `pedidosPorHora` hora 23; no aparece con `2026-03-11`.
  - `Csv_columnas`: cabecera `Id,Fecha,Mesa,Estado,Total,Items,Nota,Idioma,Puntaje,Comentario`; `Items` = `2x Capuccino; 1x Brownie`; empieza con BOM; comas/comillas escapadas RFC 4180.
  - `Csv_inyeccion`: comentario `=HYPERLINK("x")` → celda `"'=HYPERLINK(""x"")"`.
- [ ] **Paso 2–4:** FAIL → implementar (agregación en memoria tras filtrar por rango en SQL) → PASS. **Paso 5:** Commit `feat(api): metrics and CSV export`.

### Tarea 7: Docker del backend y scaffold del frontend

**Archivos:** `backend/Dockerfile` (exacto al de DEPLOY.md), `backend/.dockerignore` (`bin obj Tests`), `frontend/*` (generado), `frontend/vercel.json`, `src/environments/*`, `src/styles.css`, `src/app/app.config.ts`, `src/app/app.routes.ts`, `core/i18n/{translation.service.ts,es.json,en.json}`, `core/models/*.ts`, `core/api/{menu,pedidos,staff}.service.ts`, `core/auth/{auth.service.ts,auth.guard.ts,auth.interceptor.ts}`, `core/cart/cart.store.ts`, specs de los tres últimos.
**Produce (front):**
- `TranslationService`: `lang = signal<'es'|'en'>` (localStorage `ac.lang`, si no `navigator.language`), `t(key: string): string`, `setLang(l)`, `pick<T>(es: T, en: T): T`.
- `CartStore` por mesa: `init(codigo)`, `items = signal<CartItem[]>` (`{producto: ProductoMenu, cantidad}`), `nota`, `count`, `total` (computed), `add(p)`, `setCantidad(id, n)` (0 elimina, tope 20), `clear()`; persistido en `sessionStorage` clave `ac.cart.<codigo>`.
- `AuthService`: `token()`, `isLoggedIn()` (expira por `expiraEn`), `login(usuario, password): Observable<void>`, `logout()`; `authGuard` → `/staff/login`; `authInterceptor` añade Bearer solo a `/staff/`, ante `401` hace logout y redirige.
- Rutas: `''`→ redirige a `/staff/login`; `m/:codigo` (carta), `m/:codigo/carrito`, `m/:codigo/pedido/:id`; `staff/login`; `staff` (layout + guard) con hijos `pedidos`, `metricas`, `qr`; `**` → página no encontrada. Todas con `loadComponent`.

- [ ] **Paso 1:** `docker build -t angie-api backend` → éxito.
- [ ] **Paso 2:** `npx @angular/cli@latest new frontend --style=css --routing --ssr=false --skip-git`; Tailwind v4 (`tailwindcss @tailwindcss/postcss postcss`, `.postcssrc.json`, `@import "tailwindcss";` + tokens de tema en `styles.css`); `npm i angularx-qrcode`. `npm run build` → OK, salida en `dist/frontend/browser`.
- [ ] **Paso 3: Tests que fallan:** `cart.store.spec.ts` (add suma 1; `setCantidad(id,0)` elimina; tope 20; `total` = Σ precio×cantidad; persistencia: nueva instancia con el mismo código recupera ítems; otra mesa empieza vacía); `translation.service.spec.ts` (`t` devuelve texto por idioma; clave inexistente devuelve la clave; `setLang` persiste); `auth.service.spec.ts` (token expirado → `isLoggedIn()` false).
- [ ] **Paso 4:** Implementar → `npx ng test --watch=false` PASS. **Paso 5:** Commit `feat(web): scaffold, core services and api dockerfile`.

### Tarea 8: Zona cliente (carta, carrito, seguimiento)

Usar el skill `frontend-design:frontend-design` antes de escribir la UI. Mobile-first, identidad cálida de cafetería, botones táctiles ≥ 44 px.

**Archivos:** `cliente/carta/carta.component.ts`, `cliente/carrito/carrito.component.ts`, `cliente/seguimiento/seguimiento.component.ts`, `shared/{lang-toggle,estado-badge,estrellas}.component.ts`, specs de carrito y seguimiento.

- **Carta:** valida mesa (`GET /mesas/{codigo}`; 404 → pantalla "QR no válido"), cabecera "Mesa N" + selector ES/EN, pestañas de categoría con scroll, tarjetas con nombre/descripción/precio y control de cantidad, barra fija inferior "Ver pedido · N · S/ X" cuando hay ítems.
- **Carrito:** líneas con +/−, nota (contador /200), total, botón Enviar (deshabilitado mientras envía). Éxito → `clear()` y navegar a seguimiento con `?t=`. `422` → marcar el ítem `productoId` como agotado con mensaje y botón para quitarlo; `429` → mensaje "espera un minuto"; error de red → mensaje y reintento.
- **Seguimiento:** pasos Pendiente → En preparación → Listo → Entregado (Cancelado muestra estado aparte), detalle y total; polling 15 s con `interval` + `switchMap`, se detiene en `Entregado`/`Cancelado`; con `Listo`/`Entregado` y `!valorado` muestra 5 estrellas + comentario (/500) → gracias. Botón "Hacer otro pedido" → carta.
- [ ] **Paso 1: Tests que fallan:** `carrito.component.spec.ts`: con `422 {productoId: 3}` el ítem 3 queda marcado agotado y los demás siguen en el carrito; `seguimiento.component.spec.ts`: con estado `Listo` y `valorado=false` se muestra el formulario de estrellas; con `Pendiente` no.
- [ ] **Paso 2–4:** FAIL → implementar → PASS; `npm run build` OK. **Paso 5:** Commit `feat(web): customer ordering flow`.

### Tarea 9: Zona personal (login, pedidos, métricas, QR)

**Archivos:** `staff/layout/staff-layout.component.ts` (nav + salir), `staff/login/…`, `staff/pedidos/…`, `staff/metricas/…`, `staff/qr/…`, spec de pedidos.

- **Pedidos:** columnas/tarjetas por pedido activo (mesa grande, minutos transcurridos, ítems, nota resaltada, idioma), botones solo de las transiciones válidas (`Pendiente`: Preparar / Cancelar con confirmación; `EnPreparacion`: Listo / Cancelar; `Listo`: Entregado), polling 10 s, sonido corto + título de pestaña con contador cuando entra un pedido nuevo, `409` → recarga y aviso. Sección "Productos" con toggles de disponibilidad.
- **Métricas:** rango desde/hasta (por defecto hoy), tarjetas KPI (pedidos, ventas, ticket promedio, satisfacción ★ y nº de valoraciones), top productos (barras horizontales), pedidos por hora (barras verticales CSS), botón "Exportar CSV" (descarga con `HttpClient` `responseType: 'blob'`).
- **QR:** cuadrícula de mesas activas con `<qrcode>` de `{publicUrl}/m/{codigo}`, número grande, link copiable y botón Imprimir; CSS `@media print` oculta la navegación, 2 por fila, sin cortes de página dentro de una tarjeta.
- [ ] **Paso 1: Test que falla:** `pedidos.component.spec.ts`: un pedido `Pendiente` muestra "Preparar" y "Cancelar" y no "Entregado"; uno `Listo` muestra solo "Entregado".
- [ ] **Paso 2–4:** FAIL → implementar → PASS; `npm run build` OK. **Paso 5:** Commit `feat(web): staff panel`.

### Tarea 10: Verificación de punta a punta y documentación

- [ ] **Paso 1:** Con `docker compose up -d`, `dotnet run` (backend) y `npx ng serve --host 0.0.0.0` (frontend): recorrer con `curl` el flujo completo — login → mesas → crear pedido → estado → pasar por los 4 estados → valorar → métricas → CSV — y abrir las páginas en el navegador si hay uno disponible. Esperado: cada paso con el código HTTP de la spec.
- [ ] **Paso 2:** `dotnet test backend/Tests` y `npx ng test --watch=false` → todo PASS.
- [ ] **Paso 3:** Actualizar `README.md` (agregar `dotnet tool restore`, `docker compose up -d` antes de las pruebas, credenciales dev, comando `hash-password`, cómo abrir desde el celular, cómo correr pruebas) y `docs/DEPLOY.md` (`hash-password`, `vercel.json` ya incluido, `Cors__Origen`). Commit `docs: local setup and testing`.
