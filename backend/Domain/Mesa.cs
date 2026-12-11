namespace AngieCoffe.Api.Domain;

public class Mesa
{
    public int Id { get; set; }
    public int Numero { get; set; }
    /// <summary>Token aleatorio impreso en el QR.</summary>
    public string Codigo { get; set; } = "";
    public bool Activa { get; set; } = true;
}
