using AngieCoffe.Api.Domain;

namespace AngieCoffe.Api.Contracts;

public record LoginRequest(string Usuario, string Password);

public record LoginResponse(string Token, DateTime ExpiraEn);

public record PedidoStaffDto(int Id, int Mesa, EstadoPedido Estado, decimal Total, string? Nota, string Idioma, DateTime CreadoEn, DateTime ActualizadoEn, List<LineaPedidoDto> Items);

public record CambiarEstadoRequest(string Estado);

public record DisponibilidadRequest(bool Disponible);

public record ProductoStaffDto(int Id, string Categoria, string NombreEs, decimal Precio, bool Disponible);

public record MesaStaffDto(int Id, int Numero, string Codigo, bool Activa);

public record MetricasDto(int TotalPedidos, decimal VentasTotales, decimal TicketPromedio, double? PuntajePromedio, int TotalValoraciones, List<TopProductoDto> TopProductos, List<PedidosHoraDto> PedidosPorHora, RecomendacionesMetricaDto Recomendaciones);

/// <summary>Efecto de las recomendaciones: ventas que vinieron de un producto sugerido.</summary>
public record RecomendacionesMetricaDto(int PedidosConRecomendacion, int Unidades, decimal Ventas, decimal PorcentajeVentas);

/// <param name="Tipo">oportunidad | alerta | logro | info</param>
public record IdeaDto(string Tipo, string Titulo, string Detalle);

public record TopProductoDto(string Nombre, int Cantidad);

public record PedidosHoraDto(int Hora, int Cantidad);

public record ProductoAdminDto(int Id, int CategoriaId, string NombreEs, string NombreEn, string? DescripcionEs, string? DescripcionEn, decimal Precio, bool Disponible);

public record CategoriaAdminDto(int Id, string NombreEs, string NombreEn, int Orden, List<ProductoAdminDto> Productos);

public record CategoriaGuardarRequest(string? NombreEs, string? NombreEn);

public record ProductoGuardarRequest(int CategoriaId, string? NombreEs, string? NombreEn, string? DescripcionEs, string? DescripcionEn, decimal Precio, bool Disponible);

public record OrdenCategoriasRequest(List<int>? Ids);

public record CuentaStaffDto(int PedidoId, int Mesa, MetodoPago MetodoPago, decimal Total, DateTime SolicitadaEn);
