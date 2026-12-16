using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Data;
using AngieCoffe.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Services;

/// <summary>
/// Recomendaciones a partir del historial de pedidos del propio local (sin IA):
/// 1. "combina": productos que otros clientes pidieron junto con lo que hay en el carrito (co-ocurrencia).
/// 2. "popular": lo más pedido en los últimos días.
/// 3. "complemento": si no hay historial, un producto de una categoría que el carrito aún no tiene.
/// </summary>
public class RecomendacionService(AppDbContext db, TimeProvider reloj, IConfiguration config)
{
    public const int MaxPopulares = 4;
    public const int MaxSugeridos = 3;
    public const int MaxCarrito = 30;

    public async Task<RecomendacionesDto> SugerirAsync(IReadOnlyCollection<int> carrito, CancellationToken ct)
    {
        var dias = config.GetValue("Recomendaciones:DiasHistorial", 60);
        var desde = reloj.GetUtcNow().UtcDateTime.AddDays(-dias);

        var disponibles = await db.Productos.AsNoTracking()
            .Where(p => p.Disponible && !p.Archivado && !p.Categoria!.Archivada)
            .Select(p => new { p.CategoriaId, Dto = new ProductoMenuDto(p.Id, p.NombreEs, p.NombreEn, p.DescripcionEs, p.DescripcionEn, p.Precio, p.ImagenUrl) })
            .ToDictionaryAsync(p => p.Dto.Id, ct);

        // Volumen de una cafetería pequeña: se traen los pedidos recientes y se cuenta en memoria.
        var pedidos = await db.Pedidos.AsNoTracking()
            .Where(p => p.CreadoEn >= desde && p.Estado != EstadoPedido.Cancelado)
            .Select(p => p.Detalles.Select(d => new { d.ProductoId, d.Cantidad }).ToList())
            .ToListAsync(ct);

        var unidades = pedidos.SelectMany(p => p)
            .GroupBy(d => d.ProductoId)
            .ToDictionary(g => g.Key, g => g.Sum(d => d.Cantidad));

        var populares = unidades
            .Where(u => disponibles.ContainsKey(u.Key))
            .OrderByDescending(u => u.Value).ThenBy(u => u.Key)
            .Select(u => u.Key)
            .ToList();

        // Ids que no son productos de la carta se ignoran.
        var enCarrito = carrito.Where(disponibles.ContainsKey).ToHashSet();
        var sugeridos = new List<SugerenciaDto>();
        void Agregar(int id, string motivo, int? con = null)
        {
            if (sugeridos.Count < MaxSugeridos && !enCarrito.Contains(id) && sugeridos.All(s => s.Producto.Id != id)
                && disponibles.TryGetValue(id, out var p))
                sugeridos.Add(new SugerenciaDto(p.Dto, motivo, con));
        }

        if (enCarrito.Count > 0)
        {
            // Para cada producto candidato: en cuántos pedidos aparece junto a algo del carrito, y con qué.
            var juntos = new Dictionary<int, Dictionary<int, int>>();
            foreach (var ids in pedidos.Select(p => p.Select(d => d.ProductoId).Distinct().ToList()))
            {
                var delCarrito = ids.Where(enCarrito.Contains).ToList();
                if (delCarrito.Count == 0) continue;
                foreach (var otro in ids.Where(i => !enCarrito.Contains(i)))
                {
                    var porBase = juntos.TryGetValue(otro, out var d) ? d : juntos[otro] = [];
                    foreach (var b in delCarrito) porBase[b] = porBase.GetValueOrDefault(b) + 1;
                }
            }

            var minimo = config.GetValue("Recomendaciones:MinimoPedidosJuntos", 2);
            var combinaciones = juntos
                .Select(j => (Id: j.Key, Base: j.Value.MaxBy(b => (b.Value, -b.Key))))
                .Where(j => j.Base.Value >= minimo)
                .OrderByDescending(j => j.Base.Value).ThenBy(j => j.Id);
            foreach (var (id, b) in combinaciones) Agregar(id, "combina", b.Key);

            // Prefiere lo que completa el pedido: primero categorías que el carrito no tiene.
            var categoriasCarrito = enCarrito.Where(disponibles.ContainsKey).Select(i => disponibles[i].CategoriaId).ToHashSet();
            foreach (var id in populares.Where(i => !categoriasCarrito.Contains(disponibles[i].CategoriaId))) Agregar(id, "popular");
            foreach (var id in populares) Agregar(id, "popular");

            // Sin historial suficiente: el primer producto de cada categoría que falta.
            foreach (var g in disponibles.Values.Where(p => !categoriasCarrito.Contains(p.CategoriaId))
                         .GroupBy(p => p.CategoriaId).OrderBy(g => g.Key))
                Agregar(g.Min(p => p.Dto.Id), "complemento");
        }

        return new RecomendacionesDto(
            populares.Take(MaxPopulares).Select(id => disponibles[id].Dto).ToList(),
            sugeridos);
    }
}
