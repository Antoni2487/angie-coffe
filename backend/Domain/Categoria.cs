namespace AngieCoffe.Api.Domain;

public class Categoria
{
    public int Id { get; set; }
    public string NombreEs { get; set; } = "";
    public string NombreEn { get; set; } = "";
    public int Orden { get; set; }
    /// <summary>Eliminada de la carta; se conserva porque sus productos archivados la referencian.</summary>
    public bool Archivada { get; set; }
    public List<Producto> Productos { get; set; } = [];
}
