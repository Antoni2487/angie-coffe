# Alcance del MVP

## Incluido

- Carta digital bilingüe (ES/EN) por categorías
- QR único por mesa y vista de impresión
- Carrito, nota para cocina y envío del pedido
- Seguimiento del estado del pedido por el cliente
- Valoración post-pedido (1–5 + comentario)
- Pedir la cuenta con método de pago (Yape, Plin, efectivo, transferencia) y cancelar el pedido antes de que se prepare
- Panel del personal: pedidos activos, cambio de estado, productos agotados
- Gestión de la carta desde el panel: crear, editar, eliminar y ordenar categorías y productos
- Métricas básicas y exportación CSV
- Despliegue en servicios gratuitos
- Documentación técnica y ficha para anexos

## Fuera de alcance

- Cobro en línea (Yape/Plin/tarjeta): la app solo avisa con qué método pagará el cliente; el cobro se hace en el local
- Facturación electrónica / comprobantes SUNAT
- Gestión de mesas desde el panel (se crean por seed)
- Fotos de productos
- Múltiples usuarios y roles del personal
- Notificaciones push o por WhatsApp
- Inventario, caja o reportes contables
- App móvil nativa

## Insumos que entrega el cliente

- Carta con nombres, descripciones breves y precios
- Número de mesas
- Logo y colores (si no hay, se usa una identidad simple)
- Fotos de productos (opcional)

## Roadmap (fases futuras)

| Fase | Funcionalidad |
|---|---|
| 2 | CRUD de carta y mesas desde el panel; subida de imágenes |
| 2 | Tiempo real con SignalR en lugar de polling |
| 3 | Pago con Yape/Plin y boleta electrónica |
| 3 | Multiusuario (mesero, cocina, administrador) |
| 4 | Multi-local / SaaS para varias cafeterías (multi-tenant) |
| 4 | Más idiomas y monedas para expansión internacional |
