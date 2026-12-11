namespace AngieCoffe.Api.Domain;

public class Valoracion
{
    public int Id { get; set; }
    public int PedidoId { get; set; }
    public int Puntaje { get; set; }
    public string? Comentario { get; set; }
    public DateTime CreadoEn { get; set; }
}
