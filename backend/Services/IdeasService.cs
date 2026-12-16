using System.Globalization;
using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Data;
using AngieCoffe.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Services;

/// <summary>
/// "Ideas para el negocio": recomendaciones para la dueña a partir de los pedidos del rango.
/// Reglas simples y explicables (sin IA): combos, productos que no se venden, hora pico,
/// cancelaciones, satisfacción y el efecto de las recomendaciones.
/// </summary>
public class IdeasService(AppDbContext db, Hora hora)
{
    /// <summary>Con menos pedidos que esto, las conclusiones serían casualidad.</summary>
    public const int PedidosMinimos = 10;
    public const int MinimoCombo = 3;

    public async Task<List<IdeaDto>> GenerarAsync(DateOnly? desde, DateOnly? hasta, CancellationToken ct)
    {
        var (inicio, fin) = hora.RangoUtc(desde, hasta);
        var pedidos = await db.Pedidos.AsNoTracking()
            .Where(p => p.CreadoEn >= inicio && p.CreadoEn < fin)
            .Select(p => new
            {
                p.Estado, p.CreadoEn, p.Total,
                Puntaje = p.Valoracion == null ? (int?)null : p.Valoracion.Puntaje,
                Items = p.Detalles.Select(d => new { d.ProductoId, d.Cantidad, d.Subtotal, d.Recomendado }).ToList()
            })
            .ToListAsync(ct);

        var validos = pedidos.Where(p => p.Estado != EstadoPedido.Cancelado).ToList();
        if (validos.Count < PedidosMinimos)
            return [new IdeaDto("info", "Aún hay pocos pedidos para sacar conclusiones",
                $"Con al menos {PedidosMinimos} pedidos en las fechas elegidas aparecerán ideas sobre combos, horarios y productos. Prueba con un rango más amplio.")];

        var nombres = await db.Productos.AsNoTracking().ToDictionaryAsync(p => p.Id, p => p.NombreEs, ct);
        var ideas = new List<IdeaDto>();
        var es = CultureInfo.GetCultureInfo("es-PE");

        // 1. Combo: el par de productos que más se pide junto.
        var pares = validos
            .SelectMany(p =>
            {
                var ids = p.Items.Select(i => i.ProductoId).Distinct().OrderBy(i => i).ToList();
                return ids.SelectMany((a, i) => ids.Skip(i + 1).Select(b => (a, b)));
            })
            .GroupBy(x => x).Select(g => (Par: g.Key, Veces: g.Count()))
            .OrderByDescending(x => x.Veces).ThenBy(x => x.Par.a).ThenBy(x => x.Par.b).FirstOrDefault();
        if (pares.Veces >= MinimoCombo)
            ideas.Add(new IdeaDto("oportunidad", $"Arma un combo: {nombres[pares.Par.a]} + {nombres[pares.Par.b]}",
                $"Se pidieron juntos en {pares.Veces} pedidos. Ofrecerlos como combo, con un pequeño descuento, puede subir el ticket promedio."));

        // 2. Productos de la carta que no se vendieron.
        var vendidos = validos.SelectMany(p => p.Items).Select(i => i.ProductoId).ToHashSet();
        var sinVentas = await db.Productos.AsNoTracking()
            .Where(p => p.Disponible && !p.Archivado && !p.Categoria!.Archivada)
            .OrderBy(p => p.Id).Select(p => new { p.Id, p.NombreEs }).ToListAsync(ct);
        var quietos = sinVentas.Where(p => !vendidos.Contains(p.Id)).Select(p => p.NombreEs).ToList();
        if (quietos.Count > 0)
            ideas.Add(new IdeaDto("alerta",
                quietos.Count == 1 ? $"{quietos[0]} no se vendió" : $"{quietos.Count} productos no se vendieron",
                $"{Lista(quietos)}. Revisa su precio, mejora su descripción en la carta o pruébalos en un combo."));

        // 3. Hora pico.
        var pico = validos.GroupBy(p => hora.ALocal(p.CreadoEn).Hour)
            .Select(g => (Hora: g.Key, Pedidos: g.Count())).OrderByDescending(x => x.Pedidos).ThenBy(x => x.Hora).First();
        ideas.Add(new IdeaDto("info", $"Tu hora más fuerte es de {pico.Hora}:00 a {pico.Hora + 1}:00",
            $"Concentra {pico.Pedidos} de {validos.Count} pedidos ({Pct((double)pico.Pedidos / validos.Count)}). Asegura personal e insumos en ese horario."));

        // 4. Cancelaciones.
        var cancelados = pedidos.Count - validos.Count;
        var tasaCancelacion = (double)cancelados / pedidos.Count;
        if (tasaCancelacion >= 0.10)
            ideas.Add(new IdeaDto("alerta", $"Se cancela el {Pct(tasaCancelacion)} de los pedidos",
                $"{cancelados} pedidos cancelados. Revisa si los clientes esperan mucho antes de que empiece la preparación."));

        // 5. Satisfacción.
        var puntajes = validos.Where(p => p.Puntaje is not null).Select(p => p.Puntaje!.Value).ToList();
        if (puntajes.Count >= 3)
        {
            var promedio = puntajes.Average();
            ideas.Add(promedio < 4
                ? new IdeaDto("alerta", $"La satisfacción está en {promedio.ToString("0.0", es)} de 5",
                    "Lee los comentarios de las valoraciones bajas para encontrar qué mejorar.")
                : new IdeaDto("logro", $"Tus clientes te califican con {promedio.ToString("0.0", es)} de 5",
                    $"{puntajes.Count} valoraciones. Invita a los clientes contentos a dejar una reseña en redes."));
        }

        // 6. Efecto de las recomendaciones del sistema (lo más pedido, combina bien, Angie).
        var ventas = validos.Sum(p => p.Total);
        var ventasRecomendadas = validos.SelectMany(p => p.Items).Where(i => i.Recomendado).Sum(i => i.Subtotal);
        var peso = ventas == 0 ? 0 : (double)(ventasRecomendadas / ventas);
        ideas.Add(peso >= 0.05
            ? new IdeaDto("logro", $"Las recomendaciones ya aportan el {Pct(peso)} de tus ventas",
                $"S/ {ventasRecomendadas.ToString("N2", es)} vinieron de productos que el sistema sugirió.")
            : new IdeaDto("oportunidad", "Las recomendaciones todavía se usan poco",
                "Invita a los clientes a tocar \"Pregúntale a Angie\" en la carta: un cartel junto al código QR ayuda."));

        return ideas;
    }

    private static string Pct(double x) => Math.Round(x * 100).ToString("0", CultureInfo.InvariantCulture) + "%";

    private static string Lista(List<string> nombres) =>
        nombres.Count <= 4 ? string.Join(", ", nombres) : string.Join(", ", nombres.Take(4)) + $" y {nombres.Count - 4} más";
}
