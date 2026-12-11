using System.Net;
using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Tests;

public class SeguimientoTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private HttpClient Cliente => factory.CrearCliente();

    [Fact]
    public async Task Estado_con_token_correcto()
    {
        var p = await factory.CrearPedidoAsync(3, ("Capuccino", 2), ("Alfajor", 1));

        var r = await Cliente.GetAsync($"/api/pedidos/{p.Id}/estado?token={p.TokenSeguimiento}");

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var e = await r.LeerAsync<EstadoPedidoDto>();
        Assert.Equal(p.Id, e.Id);
        Assert.Equal(3, e.Mesa);
        Assert.Equal(EstadoPedido.Pendiente, e.Estado);
        Assert.Equal(22.50m, e.Total);
        Assert.False(e.Valorado);
        var cap = e.Items.Single(i => i.NombreEs == "Capuccino");
        Assert.Equal("Cappuccino", cap.NombreEn);
        Assert.Equal(2, cap.Cantidad);
        Assert.Equal(18.00m, cap.Subtotal);
    }

    [Fact]
    public async Task Estado_token_ajeno_404()
    {
        var mio = await factory.CrearPedidoAsync();
        var ajeno = await factory.CrearPedidoAsync();

        var r = await Cliente.GetAsync($"/api/pedidos/{mio.Id}/estado?token={ajeno.TokenSeguimiento}");

        Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
        Assert.Equal("pedido_no_encontrado", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Estado_sin_token_404()
    {
        var p = await factory.CrearPedidoAsync();

        Assert.Equal(HttpStatusCode.NotFound, (await Cliente.GetAsync($"/api/pedidos/{p.Id}/estado")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Cliente.GetAsync($"/api/pedidos/{p.Id}/estado?token=")).StatusCode);
    }

    [Fact]
    public async Task Valorar_pedido_listo_204()
    {
        var p = await factory.CrearPedidoAsync();
        await factory.FijarEstadoAsync(p.Id, EstadoPedido.Listo);

        var r = await Cliente.ValorarAsync(p.Id, new ValoracionRequest(p.TokenSeguimiento, 5, "  Rápido y fácil  "));

        Assert.Equal(HttpStatusCode.NoContent, r.StatusCode);
        var e = await (await Cliente.GetAsync($"/api/pedidos/{p.Id}/estado?token={p.TokenSeguimiento}")).LeerAsync<EstadoPedidoDto>();
        Assert.True(e.Valorado);
        using var scope = factory.CrearScope();
        var v = await factory.Db(scope).Valoraciones.SingleAsync(x => x.PedidoId == p.Id);
        Assert.Equal(5, v.Puntaje);
        Assert.Equal("Rápido y fácil", v.Comentario);
    }

    [Fact]
    public async Task Valorar_pedido_entregado_sin_comentario_204()
    {
        var p = await factory.CrearPedidoAsync();
        await factory.FijarEstadoAsync(p.Id, EstadoPedido.Entregado);

        var r = await Cliente.ValorarAsync(p.Id, new ValoracionRequest(p.TokenSeguimiento, 3, null));

        Assert.Equal(HttpStatusCode.NoContent, r.StatusCode);
    }

    [Fact]
    public async Task Valorar_dos_veces_409()
    {
        var p = await factory.CrearPedidoAsync();
        await factory.FijarEstadoAsync(p.Id, EstadoPedido.Entregado);
        await Cliente.ValorarAsync(p.Id, new ValoracionRequest(p.TokenSeguimiento, 4, null));

        var r = await Cliente.ValorarAsync(p.Id, new ValoracionRequest(p.TokenSeguimiento, 1, null));

        Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
        Assert.Equal("ya_valorado", await r.CodigoErrorAsync());
    }

    [Theory]
    [InlineData(EstadoPedido.Pendiente)]
    [InlineData(EstadoPedido.EnPreparacion)]
    [InlineData(EstadoPedido.Cancelado)]
    public async Task Valorar_no_valorable_409(EstadoPedido estado)
    {
        var p = await factory.CrearPedidoAsync();
        await factory.FijarEstadoAsync(p.Id, estado);

        var r = await Cliente.ValorarAsync(p.Id, new ValoracionRequest(p.TokenSeguimiento, 5, null));

        Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
        Assert.Equal("pedido_no_valorable", await r.CodigoErrorAsync());
    }

    [Theory]
    [InlineData(0)]
    [InlineData(6)]
    public async Task Puntaje_fuera_de_rango_400(int puntaje)
    {
        var p = await factory.CrearPedidoAsync();
        await factory.FijarEstadoAsync(p.Id, EstadoPedido.Listo);

        var r = await Cliente.ValorarAsync(p.Id, new ValoracionRequest(p.TokenSeguimiento, puntaje, null));

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("puntaje_invalido", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Comentario_501_400()
    {
        var p = await factory.CrearPedidoAsync();
        await factory.FijarEstadoAsync(p.Id, EstadoPedido.Listo);

        var r = await Cliente.ValorarAsync(p.Id, new ValoracionRequest(p.TokenSeguimiento, 5, new string('a', 501)));

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("comentario_invalido", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Valorar_token_incorrecto_404()
    {
        var p = await factory.CrearPedidoAsync();
        await factory.FijarEstadoAsync(p.Id, EstadoPedido.Listo);

        var r = await Cliente.ValorarAsync(p.Id, new ValoracionRequest("0000", 5, null));

        Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
        Assert.Equal("pedido_no_encontrado", await r.CodigoErrorAsync());
    }
}
