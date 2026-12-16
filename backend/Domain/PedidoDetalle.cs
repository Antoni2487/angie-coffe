namespace AngieCoffe.Api.Domain;

public class PedidoDetalle
{
    public int Id { get; set; }
    public int PedidoId { get; set; }
    public int ProductoId { get; set; }
    public Producto? Producto { get; set; }
    public int Cantidad { get; set; }
    /// <summary>Precio al momento del pedido (snapshot).</summary>
    public decimal PrecioUnitario { get; set; }
    public decimal Subtotal { get; set; }
    /// <summary>Lo agregó el cliente desde una recomendación del sistema.</summary>
    public bool Recomendado { get; set; }
}
