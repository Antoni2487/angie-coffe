# Angie Coffe · Pedidos por QR

Sistema de pedidos en mesa mediante código QR para cafeterías pequeñas. El cliente escanea el QR de su mesa, revisa la carta (ES/EN), arma su pedido y lo envía; el personal lo recibe en un panel y actualiza su estado. Al final, el cliente puede calificar su experiencia.

> Desarrollado por **Nimbo17** como prototipo funcional (MVP) para el proyecto de innovación de Angie Coffe.

---

## Funcionalidades

**Cliente (sin login, desde el celular)**
- Acceso por QR único por mesa (token, no número editable en la URL)
- Carta por categorías, bilingüe español / inglés
- Carrito con cantidades y nota para cocina ("sin azúcar", "para llevar")
- Envío del pedido con total calculado en el servidor
- Seguimiento del estado del pedido en tiempo casi real
- Valoración de 1 a 5 estrellas con comentario
- Pedir la cuenta indicando el método de pago (Yape, Plin, efectivo o transferencia)
- Cancelar el pedido mientras aún no se prepara
- Chat "Pregúntale a Angie" sobre la carta, con la API de Claude (opcional, se activa con una clave)

**Personal (con login)**
- Panel de pedidos activos con actualización automática
- Aviso con sonido cuando una mesa pide la cuenta, con su método de pago
- Flujo de estados: `Pendiente → En preparación → Listo → Entregado` (o `Cancelado`)
- Marcar productos como agotados
- Gestión de la carta: crear, editar, eliminar y ordenar categorías y productos
- Métricas: pedidos, ticket promedio, satisfacción, productos más pedidos
- Exportación de pedidos y valoraciones a CSV
- Generación e impresión de los QR por mesa

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | Angular 21 (standalone components, signals, lazy routes) + Tailwind CSS 4 |
| Backend | ASP.NET Core (.NET 10 LTS) Minimal API |
| ORM | Entity Framework Core + Npgsql |
| Base de datos | PostgreSQL |
| Auth | JWT (solo panel del personal) |
| Deploy | Vercel (front) · Render (API, Docker) · Supabase (PostgreSQL) |

## Estructura del repositorio

```
angie-coffe-qr/
├── frontend/              # Aplicación Angular
├── backend/               # API ASP.NET Core
├── docs/
│   ├── ARQUITECTURA.md    # Arquitectura, modelo de datos y API
│   ├── DEPLOY.md          # Variables de entorno y despliegue
│   ├── ALCANCE.md         # Alcance del MVP y roadmap
│   └── FICHA-TECNICA.md   # Ficha no técnica para anexos del proyecto
├── docker-compose.yml     # PostgreSQL local
└── README.md
```

## Inicio rápido (local)

**Requisitos:** Node 20.19+ / 22.12+, .NET 10 SDK, Docker Desktop.

```bash
# 1. Base de datos (PostgreSQL en el puerto 5433 para no chocar con un Postgres instalado)
docker compose up -d

# 2. Backend  →  http://localhost:5080
cd backend
dotnet tool restore
dotnet run            # aplica las migraciones y carga el seed al iniciar

# 3. Frontend →  http://localhost:4200
cd frontend
npm ci                # usa el lockfile (npm 10.9 tiene un bug con "npm install" desde cero)
npx ng serve --host 0.0.0.0
```

Datos de prueba (seed): 6 mesas, 4 categorías, 16 productos. Usuario del panel en desarrollo: **`angie` / `angie123`** (el hash está en `backend/appsettings.Development.json`).

**Probar como cliente desde el celular:** conecta el celular a la misma red Wi-Fi que la PC, abre el panel usando la IP de la PC (por ejemplo `http://192.168.1.20:4200/staff/qr`, no `localhost`) y escanea un QR. El link del QR usa la misma dirección con la que abriste el panel. Si Windows pregunta, permite que Node y .NET reciban conexiones en la red privada.

**Generar el hash de otra contraseña** (para `Staff__PasswordHash`):

```bash
cd backend
dotnet run -- hash-password "mi-clave-segura"
```

## Pruebas

```bash
# Backend: 164 pruebas de integración contra PostgreSQL real (Testcontainers, requiere Docker)
dotnet test backend/Tests

# Frontend: pruebas unitarias con Vitest
cd frontend && npx ng test --watch=false
```

## Documentación

- [Arquitectura, modelo de datos y API](docs/ARQUITECTURA.md)
- [Despliegue](docs/DEPLOY.md)
- [Alcance y roadmap](docs/ALCANCE.md)
- [Ficha técnica para el proyecto](docs/FICHA-TECNICA.md)

## Autor

**Antoni Montenegro** · Nimbo17 · [@nimbo1707](https://instagram.com/nimbo1707)
