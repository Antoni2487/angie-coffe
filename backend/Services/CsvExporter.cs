using System.Globalization;
using System.Text;
using AngieCoffe.Api.Data;
using AngieCoffe.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Services;

public record FilaCsv(int Id, DateTime FechaLocal, int Mesa, EstadoPedido Estado, decimal Total, string Items, string? Nota, string Idioma, int? Puntaje, string? Comentario);

public class CsvExporter(AppDbContext db, Hora hora)
{
    public const string Cabecera = "Id,Fecha,Mesa,Estado,Total,Items,Nota,Idioma,Puntaje,Comentario";

    public async Task<List<FilaCsv>> FilasAsync(DateOnly? desde, DateOnly? hasta, CancellationToken ct)
    {
        var (inicio, fin) = hora.RangoUtc(desde, hasta);
        var pedidos = await db.Pedidos.AsNoTracking()
            .Where(p => p.CreadoEn >= inicio && p.CreadoEn < fin)
            .OrderBy(p => p.CreadoEn).ThenBy(p => p.Id)
            .Select(p => new
            {
                p.Id, p.CreadoEn, Mesa = p.Mesa!.Numero, p.Estado, p.Total, p.Nota, p.Idioma,
                Puntaje = p.Valoracion == null ? (int?)null : p.Valoracion.Puntaje,
                Comentario = p.Valoracion == null ? null : p.Valoracion.Comentario,
                Items = p.Detalles.OrderBy(d => d.Id).Select(d => new { d.Cantidad, d.Producto!.NombreEs }).ToList()
            })
            .ToListAsync(ct);

        return pedidos.Select(p => new FilaCsv(p.Id, hora.ALocal(p.CreadoEn), p.Mesa, p.Estado, p.Total,
            string.Join("; ", p.Items.Select(i => $"{i.Cantidad}x {i.NombreEs}")), p.Nota, p.Idioma, p.Puntaje, p.Comentario)).ToList();
    }

    public static string Escribir(IEnumerable<FilaCsv> filas)
    {
        var inv = CultureInfo.InvariantCulture;
        var sb = new StringBuilder();
        sb.Append(Cabecera).Append("\r\n");
        foreach (var f in filas)
        {
            sb.AppendJoin(',',
                f.Id.ToString(inv),
                f.FechaLocal.ToString("yyyy-MM-dd HH:mm", inv),
                f.Mesa.ToString(inv),
                f.Estado.ToString(),
                f.Total.ToString("0.00", inv),
                Celda(f.Items),
                Celda(f.Nota),
                Celda(f.Idioma),
                f.Puntaje?.ToString(inv) ?? "",
                Celda(f.Comentario));
            sb.Append("\r\n");
        }
        return sb.ToString();
    }

    /// <summary>Celda de texto: neutraliza fórmulas (= + - @) y escapa según RFC 4180.</summary>
    public static string Celda(string? valor)
    {
        if (string.IsNullOrEmpty(valor)) return "";
        if (valor[0] is '=' or '+' or '-' or '@' or '\t' or '\r') valor = "'" + valor;
        return valor.IndexOfAny([',', '"', '\n', '\r']) >= 0
            ? "\"" + valor.Replace("\"", "\"\"") + "\""
            : valor;
    }
}
