using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Endpoints;

public static class MenuEndpoints
{
    public static RouteGroupBuilder MapMenuEndpoints(this RouteGroupBuilder api)
    {
        api.MapGet("/mesas/{codigo}", async (string codigo, AppDbContext db, CancellationToken ct) =>
        {
            var mesa = await db.Mesas.AsNoTracking()
                .Where(m => m.Codigo == codigo && m.Activa)
                .Select(m => new MesaPublicaDto(m.Numero))
                .FirstOrDefaultAsync(ct);
            return mesa is null
                ? ErrorApi.NoEncontrado("mesa_no_encontrada", "El código QR no corresponde a una mesa activa.").ToResult()
                : Results.Ok(mesa);
        });

        api.MapGet("/menu", async (AppDbContext db, CancellationToken ct) =>
        {
            var categorias = await db.Categorias.AsNoTracking().Where(c => !c.Archivada)
                .OrderBy(c => c.Orden).ThenBy(c => c.Id)
                .Select(c => new CategoriaMenuDto(c.Id, c.NombreEs, c.NombreEn,
                    c.Productos.Where(p => p.Disponible && !p.Archivado).OrderBy(p => p.Id)
                        .Select(p => new ProductoMenuDto(p.Id, p.NombreEs, p.NombreEn, p.DescripcionEs, p.DescripcionEn, p.Precio, p.ImagenUrl))
                        .ToList()))
                .ToListAsync(ct);
            return Results.Ok(categorias.Where(c => c.Productos.Count > 0));
        });

        return api;
    }
}
