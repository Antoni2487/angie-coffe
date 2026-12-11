using System.Net;
using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Tests;

public class CrearPedidoTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private async Task<CrearPedidoRequest> RequestAsync(int mesa = 1, string? idioma = "es", string? nota = null, params (string nombre, int cantidad)[] items)
    {
        var lista = new List<ItemPedidoRequest>();
        foreach (var (n, c) in items) lista.Add(new ItemPedidoRequest(await factory.ProductoIdAsync(n), c));
        return new CrearPedidoRequest(await factory.CodigoMesaAsync(mesa), idioma, nota, lista);
    }

    [Fact]
    public async Task Crea_pedido_y_calcula_total_en_servidor()
    {
        var req = await RequestAsync(4, "es", "Capuccino sin azúcar", ("Capuccino", 2), ("Espresso", 1));

        var r = await factory.CrearCliente().PostPedidoAsync(req);

        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var dto = await r.LeerAsync<PedidoCreadoDto>();
        Assert.Equal(24.00m, dto.Total);
        Assert.Equal(EstadoPedido.Pendiente, dto.Estado);
        Assert.Equal(4, dto.Mesa);
        Assert.Matches("^[0-9a-f]{32}$", dto.TokenSeguimiento);
        Assert.Equal($"/api/pedidos/{dto.Id}/estado", r.Headers.Location?.ToString());

        using var scope = factory.CrearScope();
        var pedido = await factory.Db(scope).Pedidos.Include(p => p.Detalles).SingleAsync(p => p.Id == dto.Id);
        Assert.Equal("Capuccino sin azúcar", pedido.Nota);
        Assert.Equal(2, pedido.Detalles.Count);
        var capuccino = pedido.Detalles.Single(d => d.Cantidad == 2);
        Assert.Equal(9.00m, capuccino.PrecioUnitario);
        Assert.Equal(18.00m, capuccino.Subtotal);
    }

    [Fact]
    public async Task Snapshot_de_precio()
    {
        var dto = await factory.CrearPedidoAsync(2, ("Americano", 1));

        using (var scope = factory.CrearScope())
        {
            var db = factory.Db(scope);
            var p = await db.Productos.SingleAsync(x => x.NombreEs == "Americano");
            p.Precio = 99m;
            await db.SaveChangesAsync();
        }

        using var scope2 = factory.CrearScope();
        var pedido = await factory.Db(scope2).Pedidos.Include(p => p.Detalles).SingleAsync(p => p.Id == dto.Id);
        Assert.Equal(7.00m, pedido.Total);
        Assert.Equal(7.00m, pedido.Detalles[0].PrecioUnitario);
    }

    [Fact]
    public async Task Items_vacios_400()
    {
        var r = await factory.CrearCliente().PostPedidoAsync(await RequestAsync());
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("items_vacios", await r.CodigoErrorAsync());

        var sinLista = new CrearPedidoRequest(await factory.CodigoMesaAsync(1), "es", null, null);
        var r2 = await factory.CrearCliente().PostPedidoAsync(sinLista);
        Assert.Equal(HttpStatusCode.BadRequest, r2.StatusCode);
        Assert.Equal("items_vacios", await r2.CodigoErrorAsync());
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(21)]
    public async Task Cantidad_fuera_de_rango_400(int cantidad)
    {
        var r = await factory.CrearCliente().PostPedidoAsync(await RequestAsync(1, "es", null, ("Capuccino", cantidad)));

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("cantidad_invalida", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Producto_repetido_se_suma()
    {
        var r = await factory.CrearCliente().PostPedidoAsync(await RequestAsync(1, "es", null, ("Espresso", 2), ("Espresso", 3)));
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var dto = await r.LeerAsync<PedidoCreadoDto>();
        Assert.Equal(30.00m, dto.Total);
        using (var scope = factory.CrearScope())
        {
            var detalles = await factory.Db(scope).PedidoDetalles.Where(d => d.PedidoId == dto.Id).ToListAsync();
            Assert.Single(detalles);
            Assert.Equal(5, detalles[0].Cantidad);
        }

        var r2 = await factory.CrearCliente().PostPedidoAsync(await RequestAsync(1, "es", null, ("Espresso", 15), ("Espresso", 6)));
        Assert.Equal(HttpStatusCode.BadRequest, r2.StatusCode);
        Assert.Equal("cantidad_invalida", await r2.CodigoErrorAsync());
    }

    [Fact]
    public async Task Mesa_inexistente_404()
    {
        var req = await RequestAsync(1, "es", null, ("Capuccino", 1)) with { CodigoMesa = "zzzzzzzz" };

        var r = await factory.CrearCliente().PostPedidoAsync(req);

        Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
        Assert.Equal("mesa_no_encontrada", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Producto_inexistente_422()
    {
        var req = new CrearPedidoRequest(await factory.CodigoMesaAsync(1), "es", null, [new ItemPedidoRequest(999999, 1)]);

        var r = await factory.CrearCliente().PostPedidoAsync(req);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, r.StatusCode);
        var body = await r.LeerJsonAsync();
        Assert.Equal("producto_no_disponible", body.GetProperty("codigo").GetString());
        Assert.Equal(999999, body.GetProperty("productoId").GetInt32());
    }

    [Fact]
    public async Task Producto_agotado_422()
    {
        int brownieId;
        using (var scope = factory.CrearScope())
        {
            var db = factory.Db(scope);
            var p = await db.Productos.SingleAsync(x => x.NombreEs == "Brownie");
            p.Disponible = false;
            brownieId = p.Id;
            await db.SaveChangesAsync();
        }

        var r = await factory.CrearCliente().PostPedidoAsync(await RequestAsync(1, "es", null, ("Capuccino", 1), ("Brownie", 1)));

        Assert.Equal(HttpStatusCode.UnprocessableEntity, r.StatusCode);
        var body = await r.LeerJsonAsync();
        Assert.Equal("producto_no_disponible", body.GetProperty("codigo").GetString());
        Assert.Equal(brownieId, body.GetProperty("productoId").GetInt32());
    }

    [Fact]
    public async Task Nota_mayor_a_200_400()
    {
        var r = await factory.CrearCliente().PostPedidoAsync(await RequestAsync(1, "es", new string('x', 201), ("Capuccino", 1)));

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("nota_invalida", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Nota_en_blanco_se_guarda_null_e_idioma_se_normaliza()
    {
        var r1 = await factory.CrearCliente().PostPedidoAsync(await RequestAsync(1, "fr", "   ", ("Capuccino", 1)));
        var r2 = await factory.CrearCliente().PostPedidoAsync(await RequestAsync(1, "EN", null, ("Capuccino", 1)));
        var id1 = (await r1.LeerAsync<PedidoCreadoDto>()).Id;
        var id2 = (await r2.LeerAsync<PedidoCreadoDto>()).Id;

        using var scope = factory.CrearScope();
        var db = factory.Db(scope);
        var p1 = await db.Pedidos.SingleAsync(p => p.Id == id1);
        var p2 = await db.Pedidos.SingleAsync(p => p.Id == id2);
        Assert.Null(p1.Nota);
        Assert.Equal("es", p1.Idioma);
        Assert.Equal("en", p2.Idioma);
    }

    [Fact]
    public async Task Rate_limit_429()
    {
        await using var limitada = await ApiFactory.CrearAsync(new() { ["RateLimit:PedidosPorMinuto"] = "2" });
        var cliente = limitada.CrearCliente();
        var req = new CrearPedidoRequest(await limitada.CodigoMesaAsync(1), "es", null,
            [new ItemPedidoRequest(await limitada.ProductoIdAsync("Capuccino"), 1)]);

        Assert.Equal(HttpStatusCode.Created, (await cliente.PostPedidoAsync(req)).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await cliente.PostPedidoAsync(req)).StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await cliente.PostPedidoAsync(req)).StatusCode);
    }

    [Fact]
    public async Task Limite_por_defecto_permite_hora_punta_con_wifi_compartido()
    {
        // Todas las mesas salen por la misma IP pública del Wi-Fi: 12 pedidos en un minuto deben pasar.
        await using var porDefecto = await ApiFactory.CrearAsync(new() { ["RateLimit:PedidosPorMinuto"] = ApiFactory.UsarDefault });
        var cliente = porDefecto.CrearCliente();
        var producto = await porDefecto.ProductoIdAsync("Espresso");

        for (var mesa = 1; mesa <= 6; mesa++)
        for (var vez = 0; vez < 2; vez++)
        {
            var req = new CrearPedidoRequest(await porDefecto.CodigoMesaAsync(mesa), "es", null, [new ItemPedidoRequest(producto, 1)]);
            Assert.Equal(HttpStatusCode.Created, (await cliente.PostPedidoAsync(req)).StatusCode);
        }
    }
}
