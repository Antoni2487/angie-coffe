using System.Net;
using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Tests;

public class RecomendacionesTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly DateTime Ayer = DateTime.UtcNow.AddDays(-1);

    private async Task LimpiarPedidosAsync()
    {
        using var scope = factory.CrearScope();
        var db = factory.Db(scope);
        await db.Valoraciones.ExecuteDeleteAsync();
        await db.PedidoDetalles.ExecuteDeleteAsync();
        await db.Pedidos.ExecuteDeleteAsync();
        await db.Productos.ExecuteUpdateAsync(s => s.SetProperty(p => p.Disponible, true));
    }

    private async Task<RecomendacionesDto> PedirAsync(params string[] carrito)
    {
        var ids = new List<int>();
        foreach (var n in carrito) ids.Add(await factory.ProductoIdAsync(n));
        var r = await factory.CrearCliente().GetAsync($"/api/recomendaciones?productos={string.Join(',', ids)}");
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        return await r.LeerAsync<RecomendacionesDto>();
    }

    [Fact]
    public async Task Sin_historial_sugiere_complementos_de_otras_categorias()
    {
        await LimpiarPedidosAsync();

        var r = await PedirAsync("Capuccino");

        Assert.Empty(r.MasPedidos);
        Assert.NotEmpty(r.Sugeridos);
        Assert.All(r.Sugeridos, s => Assert.Equal("complemento", s.Motivo));
        Assert.DoesNotContain(r.Sugeridos, s => s.Producto.NombreEs is "Capuccino" or "Espresso" or "Americano");
    }

    [Fact]
    public async Task Sugiere_lo_que_otros_pidieron_junto_y_dice_con_que()
    {
        await LimpiarPedidosAsync();
        await factory.InsertarPedidoAsync(Ayer, EstadoPedido.Entregado, [("Capuccino", 1), ("Cheesecake de maracuyá", 1)]);
        await factory.InsertarPedidoAsync(Ayer, EstadoPedido.Entregado, [("Capuccino", 2), ("Cheesecake de maracuyá", 1)]);
        await factory.InsertarPedidoAsync(Ayer, EstadoPedido.Entregado, [("Americano", 5)]);
        // Cancelados y antiguos no cuentan.
        await factory.InsertarPedidoAsync(Ayer, EstadoPedido.Cancelado, [("Capuccino", 1), ("Brownie", 1)]);
        await factory.InsertarPedidoAsync(Ayer, EstadoPedido.Cancelado, [("Capuccino", 1), ("Brownie", 1)]);
        await factory.InsertarPedidoAsync(DateTime.UtcNow.AddDays(-200), EstadoPedido.Entregado, [("Capuccino", 1), ("Brownie", 1)]);
        await factory.InsertarPedidoAsync(DateTime.UtcNow.AddDays(-200), EstadoPedido.Entregado, [("Capuccino", 1), ("Brownie", 1)]);

        var r = await PedirAsync("Capuccino");
        var capuccino = await factory.ProductoIdAsync("Capuccino");

        var primera = r.Sugeridos[0];
        Assert.Equal("Cheesecake de maracuyá", primera.Producto.NombreEs);
        Assert.Equal("combina", primera.Motivo);
        Assert.Equal(capuccino, primera.ConProductoId);
        Assert.DoesNotContain(r.Sugeridos, s => s.Producto.Id == capuccino);
        Assert.DoesNotContain(r.Sugeridos.Where(s => s.Motivo == "combina"), s => s.Producto.NombreEs == "Brownie");
        Assert.True(r.Sugeridos.Count <= 3);

        Assert.Equal(["Americano", "Capuccino", "Cheesecake de maracuyá"], r.MasPedidos.Select(p => p.NombreEs));
    }

    [Fact]
    public async Task No_recomienda_productos_agotados()
    {
        await LimpiarPedidosAsync();
        await factory.InsertarPedidoAsync(Ayer, EstadoPedido.Entregado, [("Capuccino", 1), ("Brownie", 1)]);
        await factory.InsertarPedidoAsync(Ayer, EstadoPedido.Entregado, [("Capuccino", 1), ("Brownie", 1)]);
        using (var scope = factory.CrearScope())
            await factory.Db(scope).Productos.Where(p => p.NombreEs == "Brownie")
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Disponible, false));

        var r = await PedirAsync("Capuccino");

        Assert.DoesNotContain(r.Sugeridos, s => s.Producto.NombreEs == "Brownie");
        Assert.DoesNotContain(r.MasPedidos, p => p.NombreEs == "Brownie");
    }

    [Fact]
    public async Task Ignora_ids_invalidos_y_carrito_vacio_no_sugiere()
    {
        var r = await factory.CrearCliente().GetAsync("/api/recomendaciones?productos=abc,-3,,999999");

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Empty((await r.LeerAsync<RecomendacionesDto>()).Sugeridos);
    }

    [Fact]
    public async Task El_pedido_guarda_que_item_vino_de_una_recomendacion_y_las_metricas_lo_suman()
    {
        await LimpiarPedidosAsync();
        var capuccino = await factory.ProductoIdAsync("Capuccino");
        var brownie = await factory.ProductoIdAsync("Brownie");

        var creado = await factory.CrearCliente().PostPedidoAsync(new CrearPedidoRequest(await factory.CodigoMesaAsync(2), "es", null,
            [new ItemPedidoRequest(capuccino, 1), new ItemPedidoRequest(brownie, 2, Recomendado: true)]));
        Assert.Equal(HttpStatusCode.Created, creado.StatusCode);

        decimal precioBrownie, total;
        using (var scope = factory.CrearScope())
        {
            var db = factory.Db(scope);
            var detalles = await db.PedidoDetalles.ToListAsync();
            Assert.True(detalles.Single(d => d.ProductoId == brownie).Recomendado);
            Assert.False(detalles.Single(d => d.ProductoId == capuccino).Recomendado);
            precioBrownie = detalles.Single(d => d.ProductoId == brownie).Subtotal;
            total = detalles.Sum(d => d.Subtotal);
        }

        var staff = await factory.CrearClienteStaffAsync();
        var hoy = DateTime.UtcNow.AddHours(-5).ToString("yyyy-MM-dd");
        var m = await (await staff.GetAsync($"/api/staff/metricas?desde={hoy}&hasta={hoy}")).LeerAsync<MetricasDto>();

        Assert.Equal(1, m.Recomendaciones.PedidosConRecomendacion);
        Assert.Equal(2, m.Recomendaciones.Unidades);
        Assert.Equal(precioBrownie, m.Recomendaciones.Ventas);
        Assert.Equal(Math.Round(precioBrownie / total, 4), m.Recomendaciones.PorcentajeVentas);
    }
}
