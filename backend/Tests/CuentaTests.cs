using System.Net;
using System.Net.Http.Json;
using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Domain;

namespace AngieCoffe.Api.Tests;

public class CuentaTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private HttpClient Cliente => factory.CrearCliente();

    private Task<HttpResponseMessage> CancelarAsync(int id, string? token) =>
        Cliente.PostAsJsonAsync($"/api/pedidos/{id}/cancelar", new CancelarPedidoRequest(token), TestJson.Opciones);

    private Task<HttpResponseMessage> PedirCuentaAsync(int id, string? token, string? metodo) =>
        Cliente.PostAsJsonAsync($"/api/pedidos/{id}/cuenta", new PedirCuentaRequest(token, metodo), TestJson.Opciones);

    private static async Task<List<CuentaStaffDto>> CuentasAsync(HttpClient staff) =>
        await (await staff.GetAsync("/api/staff/cuentas")).LeerAsync<List<CuentaStaffDto>>();

    // --- cancelar ---

    [Fact]
    public async Task Cliente_cancela_pedido_recibido()
    {
        var p = await factory.CrearPedidoAsync();

        var r = await CancelarAsync(p.Id, p.TokenSeguimiento);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Equal(EstadoPedido.Cancelado, (await r.LeerAsync<EstadoPedidoDto>()).Estado);
        var staff = await factory.CrearClienteStaffAsync();
        var activos = await (await staff.GetAsync("/api/staff/pedidos")).LeerAsync<List<PedidoStaffDto>>();
        Assert.DoesNotContain(activos, x => x.Id == p.Id);
    }

    [Theory]
    [InlineData(EstadoPedido.EnPreparacion)]
    [InlineData(EstadoPedido.Listo)]
    [InlineData(EstadoPedido.Entregado)]
    [InlineData(EstadoPedido.Cancelado)]
    public async Task No_se_cancela_si_ya_no_esta_recibido_409(EstadoPedido estado)
    {
        var p = await factory.CrearPedidoAsync();
        await factory.FijarEstadoAsync(p.Id, estado);

        var r = await CancelarAsync(p.Id, p.TokenSeguimiento);

        Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
        Assert.Equal("no_cancelable", await r.CodigoErrorAsync());
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("token-ajeno")]
    public async Task Cancelar_sin_token_valido_404(string? token)
    {
        var p = await factory.CrearPedidoAsync();

        var r = await CancelarAsync(p.Id, token);

        Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
        var e = await (await Cliente.GetAsync($"/api/pedidos/{p.Id}/estado?token={p.TokenSeguimiento}")).LeerAsync<EstadoPedidoDto>();
        Assert.Equal(EstadoPedido.Pendiente, e.Estado);
    }

    // --- pedir la cuenta ---

    [Fact]
    public async Task Estado_sin_cuenta_pedida_la_trae_nula()
    {
        var p = await factory.CrearPedidoAsync();

        var e = await (await Cliente.GetAsync($"/api/pedidos/{p.Id}/estado?token={p.TokenSeguimiento}")).LeerAsync<EstadoPedidoDto>();

        Assert.Null(e.Cuenta);
    }

    [Theory]
    [InlineData("Yape", MetodoPago.Yape)]
    [InlineData("plin", MetodoPago.Plin)]
    [InlineData("Efectivo", MetodoPago.Efectivo)]
    [InlineData("Transferencia", MetodoPago.Transferencia)]
    public async Task Pedir_cuenta_avisa_al_personal(string metodo, MetodoPago esperado)
    {
        var p = await factory.CrearPedidoAsync(4, ("Brownie", 2));
        await factory.FijarEstadoAsync(p.Id, EstadoPedido.Entregado);

        var r = await PedirCuentaAsync(p.Id, p.TokenSeguimiento, metodo);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var e = await r.LeerAsync<EstadoPedidoDto>();
        Assert.Equal(esperado, e.Cuenta!.MetodoPago);
        Assert.False(e.Cuenta.Atendida);
        var cuenta = (await CuentasAsync(await factory.CrearClienteStaffAsync())).Single(c => c.PedidoId == p.Id);
        Assert.Equal(4, cuenta.Mesa);
        Assert.Equal(esperado, cuenta.MetodoPago);
        Assert.Equal(15.00m, cuenta.Total);
    }

    [Theory]
    [InlineData("Tarjeta")]
    [InlineData("")]
    [InlineData(null)]
    [InlineData("1")]
    [InlineData("Yape,Plin")]
    public async Task Metodo_de_pago_invalido_400(string? metodo)
    {
        var p = await factory.CrearPedidoAsync();

        var r = await PedirCuentaAsync(p.Id, p.TokenSeguimiento, metodo);

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("metodo_pago_invalido", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Pedir_cuenta_con_token_ajeno_404()
    {
        var p = await factory.CrearPedidoAsync();

        var r = await PedirCuentaAsync(p.Id, "otro", "Yape");

        Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
    }

    [Fact]
    public async Task Pedido_cancelado_no_pide_cuenta_409()
    {
        var p = await factory.CrearPedidoAsync();
        await factory.FijarEstadoAsync(p.Id, EstadoPedido.Cancelado);

        var r = await PedirCuentaAsync(p.Id, p.TokenSeguimiento, "Yape");

        Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
        Assert.Equal("pedido_cancelado", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Cambiar_de_metodo_antes_de_ser_atendido_actualiza_sin_duplicar()
    {
        var p = await factory.CrearPedidoAsync();
        await PedirCuentaAsync(p.Id, p.TokenSeguimiento, "Yape");
        var staff = await factory.CrearClienteStaffAsync();
        var primera = (await CuentasAsync(staff)).Single(c => c.PedidoId == p.Id);

        var r = await PedirCuentaAsync(p.Id, p.TokenSeguimiento, "Efectivo");

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var cuenta = (await CuentasAsync(staff)).Single(c => c.PedidoId == p.Id);
        Assert.Equal(MetodoPago.Efectivo, cuenta.MetodoPago);
        Assert.Equal(primera.SolicitadaEn, cuenta.SolicitadaEn);
    }

    [Fact]
    public async Task Personal_atiende_la_cuenta()
    {
        var p = await factory.CrearPedidoAsync();
        await PedirCuentaAsync(p.Id, p.TokenSeguimiento, "Plin");
        var staff = await factory.CrearClienteStaffAsync();

        var r = await staff.PostAsync($"/api/staff/pedidos/{p.Id}/cuenta/atendida", null);

        Assert.Equal(HttpStatusCode.NoContent, r.StatusCode);
        Assert.DoesNotContain(await CuentasAsync(staff), c => c.PedidoId == p.Id);
        var e = await (await Cliente.GetAsync($"/api/pedidos/{p.Id}/estado?token={p.TokenSeguimiento}")).LeerAsync<EstadoPedidoDto>();
        Assert.True(e.Cuenta!.Atendida);
        var otraVez = await PedirCuentaAsync(p.Id, p.TokenSeguimiento, "Yape");
        Assert.Equal(HttpStatusCode.Conflict, otraVez.StatusCode);
        Assert.Equal("cuenta_atendida", await otraVez.CodigoErrorAsync());
        Assert.Equal(HttpStatusCode.NotFound, (await staff.PostAsync($"/api/staff/pedidos/{p.Id}/cuenta/atendida", null)).StatusCode);
    }

    [Fact]
    public async Task Atender_sin_cuenta_pedida_404()
    {
        var p = await factory.CrearPedidoAsync();
        var staff = await factory.CrearClienteStaffAsync();

        var r = await staff.PostAsync($"/api/staff/pedidos/{p.Id}/cuenta/atendida", null);

        Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
    }

    [Fact]
    public async Task Cuentas_en_orden_de_llegada_y_sin_cancelados()
    {
        var a = await factory.CrearPedidoAsync(1);
        var b = await factory.CrearPedidoAsync(2);
        var c = await factory.CrearPedidoAsync(3);
        await PedirCuentaAsync(b.Id, b.TokenSeguimiento, "Yape");
        await PedirCuentaAsync(a.Id, a.TokenSeguimiento, "Efectivo");
        await PedirCuentaAsync(c.Id, c.TokenSeguimiento, "Plin");
        await CancelarAsync(c.Id, c.TokenSeguimiento);

        var ids = (await CuentasAsync(await factory.CrearClienteStaffAsync())).Select(x => x.PedidoId).ToList();

        Assert.True(ids.IndexOf(b.Id) < ids.IndexOf(a.Id));
        Assert.DoesNotContain(c.Id, ids);
    }

    [Theory]
    [InlineData("GET", "/api/staff/cuentas")]
    [InlineData("POST", "/api/staff/pedidos/1/cuenta/atendida")]
    public async Task Staff_sin_token_401(string metodo, string url)
    {
        var r = await Cliente.SendAsync(new HttpRequestMessage(new HttpMethod(metodo), url));

        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
    }
}
