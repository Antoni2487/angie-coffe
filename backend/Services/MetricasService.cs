using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Data;
using AngieCoffe.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Services;

public class MetricasService(AppDbContext db, Hora hora)
{
    public async Task<MetricasDto> CalcularAsync(DateOnly? desde, DateOnly? hasta, CancellationToken ct)
    {
        var (inicio, fin) = hora.RangoUtc(desde, hasta);

        // Volumen de una cafetería pequeña: se filtra en SQL y se agrega en memoria.
        var pedidos = await db.Pedidos.AsNoTracking()
            .Where(p => p.CreadoEn >= inicio && p.CreadoEn < fin && p.Estado != EstadoPedido.Cancelado)
            .Select(p => new
            {
                p.Total,
                p.CreadoEn,
                Puntaje = p.Valoracion == null ? (int?)null : p.Valoracion.Puntaje,
                Items = p.Detalles.Select(d => new { d.Producto!.NombreEs, d.Cantidad, d.Subtotal, d.Recomendado }).ToList()
            })
            .ToListAsync(ct);

        var total = pedidos.Count;
        var ventas = pedidos.Sum(p => p.Total);
        var puntajes = pedidos.Where(p => p.Puntaje is not null).Select(p => p.Puntaje!.Value).ToList();

        var recomendados = pedidos.SelectMany(p => p.Items).Where(i => i.Recomendado).ToList();
        var ventasRecomendadas = recomendados.Sum(i => i.Subtotal);

        return new MetricasDto(
            TotalPedidos: total,
            VentasTotales: ventas,
            TicketPromedio: total == 0 ? 0m : Math.Round(ventas / total, 2, MidpointRounding.AwayFromZero),
            PuntajePromedio: puntajes.Count == 0 ? null : Math.Round(puntajes.Average(), 2),
            TotalValoraciones: puntajes.Count,
            TopProductos: pedidos.SelectMany(p => p.Items)
                .GroupBy(i => i.NombreEs)
                .Select(g => new TopProductoDto(g.Key, g.Sum(i => i.Cantidad)))
                .OrderByDescending(t => t.Cantidad).ThenBy(t => t.Nombre)
                .Take(5).ToList(),
            PedidosPorHora: pedidos
                .GroupBy(p => hora.ALocal(p.CreadoEn).Hour)
                .Select(g => new PedidosHoraDto(g.Key, g.Count()))
                .OrderBy(h => h.Hora).ToList(),
            Recomendaciones: new RecomendacionesMetricaDto(
                PedidosConRecomendacion: pedidos.Count(p => p.Items.Any(i => i.Recomendado)),
                Unidades: recomendados.Sum(i => i.Cantidad),
                Ventas: ventasRecomendadas,
                PorcentajeVentas: ventas == 0 ? 0m : Math.Round(ventasRecomendadas / ventas, 4, MidpointRounding.AwayFromZero)));
    }
}
