namespace AngieCoffe.Api.Domain;

public class Pedido
{
    public int Id { get; set; }
    public int MesaId { get; set; }
    public Mesa? Mesa { get; set; }
    public EstadoPedido Estado { get; set; } = EstadoPedido.Pendiente;
    public decimal Total { get; set; }
    public string? Nota { get; set; }
    public string Idioma { get; set; } = "es";
    public string TokenSeguimiento { get; set; } = "";
    public DateTime CreadoEn { get; set; }
    public DateTime ActualizadoEn { get; set; }
    /// <summary>Mapeado a la columna de sistema xmin: token de concurrencia optimista.</summary>
    public uint Version { get; set; }
    /// <summary>Método elegido al pedir la cuenta; null si aún no la pidió.</summary>
    public MetodoPago? MetodoPago { get; set; }
    public DateTime? CuentaSolicitadaEn { get; set; }
    public DateTime? CuentaAtendidaEn { get; set; }
    public List<PedidoDetalle> Detalles { get; set; } = [];
    public Valoracion? Valoracion { get; set; }
}
