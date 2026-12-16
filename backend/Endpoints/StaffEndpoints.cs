using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Data;
using AngieCoffe.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Endpoints;

public static class StaffEndpoints
{
    private static bool LeerRango(string? desde, string? hasta, out DateOnly? d, out DateOnly? h, out ErrorApi? error)
    {
        d = h = null;
        error = ErrorApi.Invalido("rango_invalido", "Usa fechas con formato AAAA-MM-DD y 'desde' anterior o igual a 'hasta'.");
        if (!string.IsNullOrEmpty(desde))
        {
            if (!DateOnly.TryParseExact(desde, "yyyy-MM-dd", out var x)) return false;
            d = x;
        }
        if (!string.IsNullOrEmpty(hasta))
        {
            if (!DateOnly.TryParseExact(hasta, "yyyy-MM-dd", out var y)) return false;
            h = y;
        }
        if (d is not null && h is not null && d > h) return false;
        error = null;
        return true;
    }

    public static RouteGroupBuilder MapStaffEndpoints(this RouteGroupBuilder staff)
    {
        staff.MapGet("/pedidos", async (string? estado, PedidoService servicio, CancellationToken ct) =>
            Results.Ok(await servicio.ListarActivosAsync(ct)));

        staff.MapPatch("/pedidos/{id:int}/estado", async (int id, CambiarEstadoRequest req, PedidoService servicio, CancellationToken ct) =>
        {
            var r = await servicio.CambiarEstadoAsync(id, req.Estado, ct);
            return r.Ok ? Results.Ok(r.Valor) : r.Error!.ToResult();
        });

        staff.MapGet("/cuentas", async (PedidoService servicio, CancellationToken ct) =>
            Results.Ok(await servicio.CuentasPendientesAsync(ct)));

        staff.MapPost("/pedidos/{id:int}/cuenta/atendida", async (int id, PedidoService servicio, CancellationToken ct) =>
            await servicio.AtenderCuentaAsync(id, ct)
                ? Results.NoContent()
                : ErrorApi.NoEncontrado("cuenta_no_encontrada", "No hay una cuenta pendiente para ese pedido.").ToResult());

        staff.MapGet("/productos", async (AppDbContext db, CancellationToken ct) =>
            Results.Ok(await db.Productos.AsNoTracking().Where(p => !p.Archivado)
                .OrderBy(p => p.Categoria!.Orden).ThenBy(p => p.Id)
                .Select(p => new ProductoStaffDto(p.Id, p.Categoria!.NombreEs, p.NombreEs, p.Precio, p.Disponible))
                .ToListAsync(ct)));

        staff.MapPatch("/productos/{id:int}/disponibilidad", async (int id, DisponibilidadRequest req, AppDbContext db, CancellationToken ct) =>
        {
            var n = await db.Productos.Where(p => p.Id == id && !p.Archivado)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Disponible, req.Disponible), ct);
            return n == 0
                ? ErrorApi.NoEncontrado("producto_no_encontrado", "El producto no existe.").ToResult()
                : Results.NoContent();
        });

        staff.MapGet("/mesas", async (AppDbContext db, CancellationToken ct) =>
            Results.Ok(await db.Mesas.AsNoTracking().OrderBy(m => m.Numero)
                .Select(m => new MesaStaffDto(m.Id, m.Numero, m.Codigo, m.Activa))
                .ToListAsync(ct)));

        staff.MapGet("/metricas", async (string? desde, string? hasta, MetricasService metricas, CancellationToken ct) =>
        {
            if (!LeerRango(desde, hasta, out var d, out var h, out var error)) return error!.ToResult();
            return Results.Ok(await metricas.CalcularAsync(d, h, ct));
        });

        staff.MapGet("/ideas", async (string? desde, string? hasta, IdeasService ideas, CancellationToken ct) =>
        {
            if (!LeerRango(desde, hasta, out var d, out var h, out var error)) return error!.ToResult();
            return Results.Ok(await ideas.GenerarAsync(d, h, ct));
        });

        staff.MapGet("/export/pedidos.csv", async (string? desde, string? hasta, CsvExporter exporter, Hora hora, CancellationToken ct) =>
        {
            if (!LeerRango(desde, hasta, out var d, out var h, out var error)) return error!.ToResult();
            var filas = await exporter.FilasAsync(d, h, ct);
            var bytes = System.Text.Encoding.UTF8.GetPreamble()
                .Concat(System.Text.Encoding.UTF8.GetBytes(CsvExporter.Escribir(filas))).ToArray();
            var ini = d ?? h ?? hora.HoyLocal();
            var fin = h ?? d ?? hora.HoyLocal();
            return Results.File(bytes, "text/csv; charset=utf-8", $"pedidos-{ini:yyyy-MM-dd}-{fin:yyyy-MM-dd}.csv");
        });

        return staff;
    }
}
