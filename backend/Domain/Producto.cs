namespace AngieCoffe.Api.Domain;

public class Producto
{
    public int Id { get; set; }
    public int CategoriaId { get; set; }
    public Categoria? Categoria { get; set; }
    public string NombreEs { get; set; } = "";
    public string NombreEn { get; set; } = "";
    public string? DescripcionEs { get; set; }
    public string? DescripcionEn { get; set; }
    public decimal Precio { get; set; }
    public string? ImagenUrl { get; set; }
    public bool Disponible { get; set; } = true;
    /// <summary>Eliminado de la carta; se conserva para el historial de pedidos.</summary>
    public bool Archivado { get; set; }
}
