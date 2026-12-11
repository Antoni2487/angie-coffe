using AngieCoffe.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Tests;

public class SeedTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Seed_crea_datos_iniciales()
    {
        using var scope = factory.CrearScope();
        var db = factory.Db(scope);

        var mesas = await db.Mesas.OrderBy(m => m.Numero).ToListAsync();
        Assert.Equal([1, 2, 3, 4, 5, 6], mesas.Select(m => m.Numero));
        Assert.All(mesas, m => Assert.True(m.Activa));
        Assert.All(mesas, m => Assert.Matches("^[a-z0-9]{8}$", m.Codigo));
        Assert.Equal(6, mesas.Select(m => m.Codigo).Distinct().Count());

        Assert.Equal(4, await db.Categorias.CountAsync());
        Assert.Equal(16, await db.Productos.CountAsync());
        Assert.True(await db.Productos.AllAsync(p => p.Disponible));
    }

    [Fact]
    public async Task Seed_es_idempotente()
    {
        using var scope = factory.CrearScope();
        var db = factory.Db(scope);

        await Seed.EjecutarAsync(db);

        Assert.Equal(6, await db.Mesas.CountAsync());
        Assert.Equal(4, await db.Categorias.CountAsync());
        Assert.Equal(16, await db.Productos.CountAsync());
    }
}
