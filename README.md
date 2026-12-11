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

**Personal (con login)**
- Panel de pedidos activos con actualización automática
- Flujo de estados: `Pendiente → En preparación → Listo → Entregado` (o `Cancelado`)
- Marcar productos como agotados
- Métricas: pedidos, ticket promedio, satisfacción, productos más pedidos
- Exportación de pedidos y valoraciones a CSV
- Generación e impresión de los QR por mesa

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | Angular (standalone components, signals, lazy routes) + Tailwind CSS |
| Backend | ASP.NET Core (.NET 10 LTS) Minimal API |
| ORM | Entity Framework Core + Npgsql |
| Base de datos | PostgreSQL |
| Auth | JWT (solo panel del personal) |
| Deploy | Vercel (front) · Render (API, Docker) · Neon (PostgreSQL) |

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

**Requisitos:** Node 20+, Angular CLI, .NET 10 SDK, Docker.

```bash
# 1. Base de datos
docker compose up -d

# 2. Backend  →  http://localhost:5080
cd backend
dotnet ef database update
dotnet run

# 3. Frontend →  http://localhost:4200
cd frontend
npm install
ng serve
```

Datos de prueba (seed): 6 mesas, 4 categorías, ~16 productos y un usuario de personal definido en `appsettings.Development.json`.

Para probar como cliente: entra a `/staff/qr`, copia el link de una mesa y ábrelo en el celular (misma red) o en otra pestaña.

## Documentación

- [Arquitectura, modelo de datos y API](docs/ARQUITECTURA.md)
- [Despliegue](docs/DEPLOY.md)
- [Alcance y roadmap](docs/ALCANCE.md)
- [Ficha técnica para el proyecto](docs/FICHA-TECNICA.md)

## Autor

**Antoni Montenegro** · Nimbo17 · [@nimbo1707](https://instagram.com/nimbo1707)
