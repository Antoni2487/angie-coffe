# Ficha técnica del prototipo

*Texto pensado para el anexo "Documentación técnica complementaria" y la sección "Producto mínimo viable" del proyecto. Lenguaje no técnico; copiar y adaptar al formato del documento.*

## Nombre
Sistema de pedidos por QR – Angie Coffe

## Descripción
Plataforma web que permite a los clientes de Angie Coffe hacer su pedido desde su propio celular, escaneando un código QR ubicado en la mesa, sin descargar aplicaciones ni registrarse. El personal recibe los pedidos en un panel, los prepara y actualiza su estado, que el cliente puede ver en tiempo casi real.

## Problema que atiende
En una cafetería pequeña con atención convencional, en horas punta el personal debe tomar pedidos mesa por mesa, lo que genera esperas, errores al anotar y menos tiempo para preparar. El cliente, además, no siempre tiene la carta a mano ni conoce los precios actualizados.

## Cómo funciona
1. El cliente escanea el QR de su mesa con la cámara del celular.
2. Se abre la carta digital, en español o inglés.
3. Elige productos, agrega una nota si desea y envía el pedido.
4. El pedido aparece al instante en el panel del personal, con la mesa y el detalle.
5. El personal cambia el estado (en preparación, listo, entregado) y el cliente lo ve en su pantalla.
6. Al terminar, el cliente califica su experiencia de 1 a 5 estrellas.

## Funcionalidades principales
- Carta digital bilingüe siempre actualizada
- Pedido desde la mesa sin esperar al mozo
- Seguimiento del pedido
- Encuesta de satisfacción integrada
- Panel de pedidos y productos agotados
- Indicadores: número de pedidos, ticket promedio, satisfacción y productos más vendidos

## Elementos innovadores
- Digitaliza la toma de pedidos sin hardware adicional: solo QR impresos y el celular del cliente.
- Recolecta datos reales de consumo y satisfacción que antes no existían en el negocio.
- Carta en inglés como base para atender turistas y para una futura expansión a otros mercados.
- Arquitectura escalable para ofrecer el sistema como servicio a otras cafeterías.

## Tecnología utilizada
Aplicación web desarrollada en Angular (interfaz), ASP.NET Core (servidor) y PostgreSQL (base de datos), desplegada en la nube (Vercel, Render y Supabase).

## Costos de operación del prototipo
Infraestructura en planes gratuitos: S/ 0 mensuales. Impresión de QR: costo mínimo (una hoja por mesa). Para operación continua se recomienda un plan de hosting pagado (referencial: USD 7–20/mes).

## Validación
El sistema registra automáticamente cada pedido y su valoración. Para la validación del prototipo se recomienda:
- Hacer una prueba con al menos 15 usuarios (clientes o compañeros simulando clientes).
- Exportar los resultados desde el panel (CSV) e incluir: total de pedidos, ticket promedio, puntaje promedio y comentarios relevantes.
- Adjuntar capturas del panel de métricas y fotos de la prueba.

## Capturas
*(Insertar: carta, carrito, seguimiento del pedido, panel del personal, métricas, QR impreso en mesa.)*
