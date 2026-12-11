using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Data;
using AngieCoffe.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Endpoints;

public static class StaffEndpoints
{
    public static RouteGroupBuilder MapStaffEndpoints(this RouteGroupBuilder staff)
    {
        staff.MapGet("/pedidos", async (string? estado, PedidoService servicio, CancellationToken ct) =>
            Results.Ok(await servicio.ListarActivosAsync(ct)));

        staff.MapPatch("/pedidos/{id:int}/estado", async (int id, CambiarEstadoRequest req, PedidoService servicio, CancellationToken ct) =>
        {
            var r = await servicio.CambiarEstadoAsync(id, req.Estado, ct);
            return r.Ok ? Results.Ok(r.Valor) : r.Error!.ToResult();
        });

        staff.MapGet("/productos", async (AppDbContext db, CancellationToken ct) =>
            Results.Ok(await db.Productos.AsNoTracking()
                .OrderBy(p => p.Categoria!.Orden).ThenBy(p => p.Id)
                .Select(p => new ProductoStaffDto(p.Id, p.Categoria!.NombreEs, p.NombreEs, p.Precio, p.Disponible))
                .ToListAsync(ct)));

        staff.MapPatch("/productos/{id:int}/disponibilidad", async (int id, DisponibilidadRequest req, AppDbContext db, CancellationToken ct) =>
        {
            var n = await db.Productos.Where(p => p.Id == id)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Disponible, req.Disponible), ct);
            return n == 0
                ? ErrorApi.NoEncontrado("producto_no_encontrado", "El producto no existe.").ToResult()
                : Results.NoContent();
        });

        staff.MapGet("/mesas", async (AppDbContext db, CancellationToken ct) =>
            Results.Ok(await db.Mesas.AsNoTracking().OrderBy(m => m.Numero)
                .Select(m => new MesaStaffDto(m.Id, m.Numero, m.Codigo, m.Activa))
                .ToListAsync(ct)));

        return staff;
    }
}
