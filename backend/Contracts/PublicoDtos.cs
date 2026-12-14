using AngieCoffe.Api.Domain;

namespace AngieCoffe.Api.Contracts;

public record MesaPublicaDto(int Numero);

public record CategoriaMenuDto(int Id, string NombreEs, string NombreEn, List<ProductoMenuDto> Productos);

public record ProductoMenuDto(int Id, string NombreEs, string NombreEn, string? DescripcionEs, string? DescripcionEn, decimal Precio, string? ImagenUrl);

public record ItemPedidoRequest(int ProductoId, int Cantidad);

public record CrearPedidoRequest(string CodigoMesa, string? Idioma, string? Nota, List<ItemPedidoRequest>? Items);

public record PedidoCreadoDto(int Id, int Mesa, EstadoPedido Estado, decimal Total, string TokenSeguimiento);

public record LineaPedidoDto(int ProductoId, string NombreEs, string NombreEn, int Cantidad, decimal PrecioUnitario, decimal Subtotal);

public record EstadoPedidoDto(int Id, int Mesa, EstadoPedido Estado, decimal Total, string? Nota, DateTime CreadoEn, DateTime ActualizadoEn, List<LineaPedidoDto> Items, bool Valorado, CuentaDto? Cuenta);

public record CuentaDto(MetodoPago MetodoPago, DateTime SolicitadaEn, bool Atendida);

public record CancelarPedidoRequest(string? Token);

public record PedirCuentaRequest(string? Token, string? MetodoPago);

public record ValoracionRequest(string? Token, int Puntaje, string? Comentario);
