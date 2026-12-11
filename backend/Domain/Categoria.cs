namespace AngieCoffe.Api.Domain;

public class Categoria
{
    public int Id { get; set; }
    public string NombreEs { get; set; } = "";
    public string NombreEn { get; set; } = "";
    public int Orden { get; set; }
    public List<Producto> Productos { get; set; } = [];
}
