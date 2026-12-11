using AngieCoffe.Api.Domain;

namespace AngieCoffe.Api.Contracts;

public record LoginRequest(string Usuario, string Password);

public record LoginResponse(string Token, DateTime ExpiraEn);

public record PedidoStaffDto(int Id, int Mesa, EstadoPedido Estado, decimal Total, string? Nota, string Idioma, DateTime CreadoEn, DateTime ActualizadoEn, List<LineaPedidoDto> Items);

public record CambiarEstadoRequest(string Estado);

public record DisponibilidadRequest(bool Disponible);

public record ProductoStaffDto(int Id, string Categoria, string NombreEs, decimal Precio, bool Disponible);

public record MesaStaffDto(int Id, int Numero, string Codigo, bool Activa);

public record MetricasDto(int TotalPedidos, decimal VentasTotales, decimal TicketPromedio, double? PuntajePromedio, int TotalValoraciones, List<TopProductoDto> TopProductos, List<PedidosHoraDto> PedidosPorHora);

public record TopProductoDto(string Nombre, int Cantidad);

public record PedidosHoraDto(int Hora, int Cantidad);
