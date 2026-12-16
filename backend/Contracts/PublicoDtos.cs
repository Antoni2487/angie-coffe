using AngieCoffe.Api.Domain;

namespace AngieCoffe.Api.Contracts;

public record MesaPublicaDto(int Numero);

public record CategoriaMenuDto(int Id, string NombreEs, string NombreEn, List<ProductoMenuDto> Productos);

public record ProductoMenuDto(int Id, string NombreEs, string NombreEn, string? DescripcionEs, string? DescripcionEn, decimal Precio, string? ImagenUrl);

/// <param name="Recomendado">El cliente lo agregó desde una recomendación (para medir su efecto).</param>
public record ItemPedidoRequest(int ProductoId, int Cantidad, bool Recomendado = false);

public record CrearPedidoRequest(string CodigoMesa, string? Idioma, string? Nota, List<ItemPedidoRequest>? Items);

public record PedidoCreadoDto(int Id, int Mesa, EstadoPedido Estado, decimal Total, string TokenSeguimiento);

public record LineaPedidoDto(int ProductoId, string NombreEs, string NombreEn, int Cantidad, decimal PrecioUnitario, decimal Subtotal);

public record EstadoPedidoDto(int Id, int Mesa, EstadoPedido Estado, decimal Total, string? Nota, DateTime CreadoEn, DateTime ActualizadoEn, List<LineaPedidoDto> Items, bool Valorado, CuentaDto? Cuenta);

public record CuentaDto(MetodoPago MetodoPago, DateTime SolicitadaEn, bool Atendida);

/// <param name="Motivo">combina | popular | complemento</param>
/// <param name="ConProductoId">Producto del carrito con el que suele pedirse (solo si Motivo = combina).</param>
public record SugerenciaDto(ProductoMenuDto Producto, string Motivo, int? ConProductoId);

public record RecomendacionesDto(List<ProductoMenuDto> MasPedidos, List<SugerenciaDto> Sugeridos);

public record ChatMensajeDto(string Rol, string Texto);

/// <param name="Carrito">Ids de los productos que ya tiene en su pedido.</param>
public record ChatRequest(string? CodigoMesa, string? Idioma, List<ChatMensajeDto>? Mensajes, List<int>? Carrito);

public record ProductoSugeridoDto(ProductoMenuDto Producto, int Cantidad);

public record ChatRespuestaDto(string Respuesta, List<ProductoSugeridoDto> Productos);

public record ChatEstadoDto(bool Disponible);

public record CancelarPedidoRequest(string? Token);

public record PedirCuentaRequest(string? Token, string? MetodoPago);

public record ValoracionRequest(string? Token, int Puntaje, string? Comentario);
