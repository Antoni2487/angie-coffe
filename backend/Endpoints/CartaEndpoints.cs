using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Data;
using AngieCoffe.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Endpoints;

/// <summary>Gestión de la carta por el personal. Eliminar archiva: los pedidos pasados siguen apuntando al producto.</summary>
public static class CartaEndpoints
{
    private const int NombreCategoriaMax = 80, NombreProductoMax = 100, DescripcionMax = 300;
    private const decimal PrecioMax = 9999.99m;

    private static string? Limpio(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();

    private static ProductoAdminDto Dto(Producto p) =>
        new(p.Id, p.CategoriaId, p.NombreEs, p.NombreEn, p.DescripcionEs, p.DescripcionEn, p.Precio, p.Disponible);

    private static CategoriaAdminDto Dto(Categoria c, IEnumerable<Producto> productos) =>
        new(c.Id, c.NombreEs, c.NombreEn, c.Orden, [.. productos.Select(Dto)]);

    private static ErrorApi? ValidarCategoria(CategoriaGuardarRequest req, out string es, out string en)
    {
        es = Limpio(req.NombreEs) ?? "";
        en = Limpio(req.NombreEn) ?? es;
        return es.Length == 0 || es.Length > NombreCategoriaMax || en.Length > NombreCategoriaMax
            ? ErrorApi.Invalido("categoria_invalida", $"El nombre es obligatorio y admite hasta {NombreCategoriaMax} caracteres.")
            : null;
    }

    private static async Task<ErrorApi?> ValidarProductoAsync(ProductoGuardarRequest req, AppDbContext db, CancellationToken ct)
    {
        var es = Limpio(req.NombreEs);
        var en = Limpio(req.NombreEn) ?? es;
        if (es is null || es.Length > NombreProductoMax || en!.Length > NombreProductoMax)
            return ErrorApi.Invalido("producto_invalido", $"El nombre es obligatorio y admite hasta {NombreProductoMax} caracteres.");
        if ((Limpio(req.DescripcionEs)?.Length ?? 0) > DescripcionMax || (Limpio(req.DescripcionEn)?.Length ?? 0) > DescripcionMax)
            return ErrorApi.Invalido("producto_invalido", $"La descripción admite hasta {DescripcionMax} caracteres.");
        if (req.Precio <= 0 || req.Precio > PrecioMax || decimal.Round(req.Precio, 2) != req.Precio)
            return ErrorApi.Invalido("producto_invalido", $"El precio debe ser mayor que 0, hasta S/ {PrecioMax}, con máximo 2 decimales.");
        if (!await db.Categorias.AnyAsync(c => c.Id == req.CategoriaId && !c.Archivada, ct))
            return ErrorApi.Invalido("categoria_no_encontrada", "La categoría elegida no existe.");
        return null;
    }

    private static void Aplicar(Producto p, ProductoGuardarRequest req)
    {
        p.CategoriaId = req.CategoriaId;
        p.NombreEs = Limpio(req.NombreEs)!;
        p.NombreEn = Limpio(req.NombreEn) ?? p.NombreEs;
        p.DescripcionEs = Limpio(req.DescripcionEs);
        p.DescripcionEn = Limpio(req.DescripcionEn);
        p.Precio = req.Precio;
        p.Disponible = req.Disponible;
    }

    private static ErrorApi ProductoNoEncontrado => ErrorApi.NoEncontrado("producto_no_encontrado", "El producto no existe.");
    private static ErrorApi CategoriaNoEncontrada => ErrorApi.NoEncontrado("categoria_no_encontrada", "La categoría no existe.");

    public static RouteGroupBuilder MapCartaEndpoints(this RouteGroupBuilder staff)
    {
        staff.MapGet("/carta", async (AppDbContext db, CancellationToken ct) =>
        {
            var categorias = await db.Categorias.AsNoTracking().Where(c => !c.Archivada)
                .OrderBy(c => c.Orden).ThenBy(c => c.Id)
                .Include(c => c.Productos.Where(p => !p.Archivado).OrderBy(p => p.Id))
                .ToListAsync(ct);
            return Results.Ok(categorias.Select(c => Dto(c, c.Productos)));
        });

        staff.MapPost("/categorias", async (CategoriaGuardarRequest req, AppDbContext db, CancellationToken ct) =>
        {
            if (ValidarCategoria(req, out var es, out var en) is { } error) return error.ToResult();
            var orden = (await db.Categorias.Where(c => !c.Archivada).MaxAsync(c => (int?)c.Orden, ct) ?? 0) + 1;
            var categoria = new Categoria { NombreEs = es, NombreEn = en, Orden = orden };
            db.Categorias.Add(categoria);
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/staff/categorias/{categoria.Id}", Dto(categoria, []));
        });

        // Va antes que /categorias/{id:int}: "orden" no es un entero, así que no hay ambigüedad.
        staff.MapPut("/categorias/orden", async (OrdenCategoriasRequest req, AppDbContext db, CancellationToken ct) =>
        {
            var categorias = await db.Categorias.Where(c => !c.Archivada).ToListAsync(ct);
            var ids = req.Ids ?? [];
            if (ids.Count != categorias.Count || ids.Distinct().Count() != ids.Count || !categorias.All(c => ids.Contains(c.Id)))
                return ErrorApi.Invalido("orden_invalido", "Envía todas las categorías, cada una una sola vez.").ToResult();
            foreach (var c in categorias) c.Orden = ids.IndexOf(c.Id) + 1;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        staff.MapPut("/categorias/{id:int}", async (int id, CategoriaGuardarRequest req, AppDbContext db, CancellationToken ct) =>
        {
            if (ValidarCategoria(req, out var es, out var en) is { } error) return error.ToResult();
            var categoria = await db.Categorias.FirstOrDefaultAsync(c => c.Id == id && !c.Archivada, ct);
            if (categoria is null) return CategoriaNoEncontrada.ToResult();
            categoria.NombreEs = es;
            categoria.NombreEn = en;
            await db.SaveChangesAsync(ct);
            var productos = await db.Productos.AsNoTracking().Where(p => p.CategoriaId == id && !p.Archivado).OrderBy(p => p.Id).ToListAsync(ct);
            return Results.Ok(Dto(categoria, productos));
        });

        staff.MapDelete("/categorias/{id:int}", async (int id, AppDbContext db, CancellationToken ct) =>
        {
            var categoria = await db.Categorias.FirstOrDefaultAsync(c => c.Id == id && !c.Archivada, ct);
            if (categoria is null) return CategoriaNoEncontrada.ToResult();
            if (await db.Productos.AnyAsync(p => p.CategoriaId == id && !p.Archivado, ct))
                return ErrorApi.Conflicto("categoria_con_productos", "Mueve o elimina sus productos antes de eliminar la categoría.").ToResult();
            categoria.Archivada = true;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        staff.MapPost("/productos", async (ProductoGuardarRequest req, AppDbContext db, CancellationToken ct) =>
        {
            if (await ValidarProductoAsync(req, db, ct) is { } error) return error.ToResult();
            var producto = new Producto();
            Aplicar(producto, req);
            db.Productos.Add(producto);
            await db.SaveChangesAsync(ct);
            return Results.Created($"/api/staff/productos/{producto.Id}", Dto(producto));
        });

        staff.MapPut("/productos/{id:int}", async (int id, ProductoGuardarRequest req, AppDbContext db, CancellationToken ct) =>
        {
            var producto = await db.Productos.FirstOrDefaultAsync(p => p.Id == id && !p.Archivado, ct);
            if (producto is null) return ProductoNoEncontrado.ToResult();
            if (await ValidarProductoAsync(req, db, ct) is { } error) return error.ToResult();
            Aplicar(producto, req);
            await db.SaveChangesAsync(ct);
            return Results.Ok(Dto(producto));
        });

        staff.MapDelete("/productos/{id:int}", async (int id, AppDbContext db, CancellationToken ct) =>
        {
            var n = await db.Productos.Where(p => p.Id == id && !p.Archivado)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Archivado, true).SetProperty(p => p.Disponible, false), ct);
            return n == 0 ? ProductoNoEncontrado.ToResult() : Results.NoContent();
        });

        return staff;
    }
}
