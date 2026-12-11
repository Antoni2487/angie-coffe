using System.Net;
using System.Net.Http.Json;
using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace AngieCoffe.Api.Tests;

public class StaffTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Login_correcto()
    {
        var r = await factory.CrearCliente().LoginAsync(ApiFactory.StaffUsuario, ApiFactory.StaffPassword);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var login = await r.LeerAsync<LoginResponse>();
        Assert.False(string.IsNullOrEmpty(login.Token));
        Assert.InRange(login.ExpiraEn, DateTime.UtcNow.AddMinutes(478), DateTime.UtcNow.AddMinutes(481));
    }

    [Theory]
    [InlineData(ApiFactory.StaffUsuario, "otra-clave")]
    [InlineData("otro-usuario", ApiFactory.StaffPassword)]
    [InlineData("", "")]
    public async Task Login_incorrecto_401(string usuario, string password)
    {
        var r = await factory.CrearCliente().LoginAsync(usuario, password);

        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
    }

    [Theory]
    [InlineData("GET", "/api/staff/pedidos?estado=activos")]
    [InlineData("PATCH", "/api/staff/pedidos/1/estado")]
    [InlineData("PATCH", "/api/staff/productos/1/disponibilidad")]
    [InlineData("GET", "/api/staff/productos")]
    [InlineData("GET", "/api/staff/mesas")]
    [InlineData("GET", "/api/staff/metricas")]
    [InlineData("GET", "/api/staff/export/pedidos.csv")]
    public async Task Staff_sin_token_401(string metodo, string url)
    {
        var req = new HttpRequestMessage(new HttpMethod(metodo), url) { Content = JsonContent.Create(new { }) };

        var r = await factory.CrearCliente().SendAsync(req);

        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
    }

    [Fact]
    public async Task Activos_excluye_entregados_y_cancelados_orden_ascendente()
    {
        var a = await factory.CrearPedidoAsync(1);
        var b = await factory.CrearPedidoAsync(2, ("Brownie", 2));
        var entregado = await factory.CrearPedidoAsync(3);
        var cancelado = await factory.CrearPedidoAsync(4);
        await factory.FijarEstadoAsync(entregado.Id, EstadoPedido.Entregado);
        await factory.FijarEstadoAsync(cancelado.Id, EstadoPedido.Cancelado);
        var staff = await factory.CrearClienteStaffAsync();

        var r = await staff.GetAsync("/api/staff/pedidos?estado=activos");

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var lista = await r.LeerAsync<List<PedidoStaffDto>>();
        var ids = lista.Select(p => p.Id).ToList();
        Assert.DoesNotContain(entregado.Id, ids);
        Assert.DoesNotContain(cancelado.Id, ids);
        Assert.True(ids.IndexOf(a.Id) < ids.IndexOf(b.Id));
        Assert.Equal(lista.OrderBy(p => p.CreadoEn).Select(p => p.Id), ids);
        var pb = lista.Single(p => p.Id == b.Id);
        Assert.Equal(2, pb.Mesa);
        Assert.Equal("es", pb.Idioma);
        Assert.Equal("Brownie", pb.Items.Single().NombreEs);
    }

    [Fact]
    public async Task Cambiar_estado_valido_200()
    {
        var p = await factory.CrearPedidoAsync();
        var staff = await factory.CrearClienteStaffAsync();

        var r = await staff.CambiarEstadoAsync(p.Id, "EnPreparacion");

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var dto = await r.LeerAsync<PedidoStaffDto>();
        Assert.Equal(EstadoPedido.EnPreparacion, dto.Estado);
        Assert.True(dto.ActualizadoEn > dto.CreadoEn);
    }

    [Fact]
    public async Task Transicion_invalida_409()
    {
        var p = await factory.CrearPedidoAsync();
        var staff = await factory.CrearClienteStaffAsync();

        var r = await staff.CambiarEstadoAsync(p.Id, "Entregado");

        Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
        Assert.Equal("transicion_invalida", await r.CodigoErrorAsync());
    }

    [Theory]
    [InlineData("Preparando")]
    [InlineData("")]
    [InlineData("1")]
    public async Task Estado_desconocido_400(string estado)
    {
        var p = await factory.CrearPedidoAsync();
        var staff = await factory.CrearClienteStaffAsync();

        var r = await staff.CambiarEstadoAsync(p.Id, estado);

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("estado_invalido", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Pedido_inexistente_404()
    {
        var staff = await factory.CrearClienteStaffAsync();

        var r = await staff.CambiarEstadoAsync(999999, "EnPreparacion");

        Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
    }

    [Fact]
    public async Task Disponibilidad_false_oculta_del_menu_y_listar_productos_incluye_agotados()
    {
        var id = await factory.ProductoIdAsync("Torta de chocolate");
        var staff = await factory.CrearClienteStaffAsync();

        var r = await staff.PatchAsJsonAsync($"/api/staff/productos/{id}/disponibilidad", new DisponibilidadRequest(false), TestJson.Opciones);

        Assert.Equal(HttpStatusCode.NoContent, r.StatusCode);
        var menu = await (await factory.CrearCliente().GetAsync("/api/menu")).LeerAsync<List<CategoriaMenuDto>>();
        Assert.DoesNotContain(menu.SelectMany(c => c.Productos), p => p.Id == id);
        var productos = await (await staff.GetAsync("/api/staff/productos")).LeerAsync<List<ProductoStaffDto>>();
        Assert.Equal(16, productos.Count);
        var torta = productos.Single(p => p.Id == id);
        Assert.False(torta.Disponible);
        Assert.Equal("Postres", torta.Categoria);

        var r404 = await staff.PatchAsJsonAsync("/api/staff/productos/999999/disponibilidad", new DisponibilidadRequest(true), TestJson.Opciones);
        Assert.Equal(HttpStatusCode.NotFound, r404.StatusCode);
    }

    [Fact]
    public async Task Mesas_devuelve_6_con_codigo()
    {
        var staff = await factory.CrearClienteStaffAsync();

        var mesas = await (await staff.GetAsync("/api/staff/mesas")).LeerAsync<List<MesaStaffDto>>();

        Assert.Equal([1, 2, 3, 4, 5, 6], mesas.Select(m => m.Numero));
        Assert.All(mesas, m => Assert.Matches("^[a-z0-9]{8}$", m.Codigo));
    }

    [Fact]
    public async Task Cambio_concurrente_con_version_vieja_409()
    {
        var p = await factory.CrearPedidoAsync();
        var staff = await factory.CrearClienteStaffAsync();

        // Simula dos tablets: ambas leen el pedido "Pendiente"; la primera lo cancela.
        using var scope = factory.CrearScope();
        var servicio = scope.ServiceProvider.GetRequiredService<AngieCoffe.Api.Services.PedidoService>();
        var db = factory.Db(scope);
        var copiaVieja = await db.Pedidos.SingleAsync(x => x.Id == p.Id); // tracked, versión actual
        Assert.Equal(HttpStatusCode.OK, (await staff.CambiarEstadoAsync(p.Id, "Cancelado")).StatusCode);

        // La segunda intenta pasarlo a preparación con su copia desactualizada.
        var r = await servicio.CambiarEstadoAsync(p.Id, "EnPreparacion", CancellationToken.None);

        Assert.False(r.Ok);
        Assert.Equal(409, r.Error!.Status);
    }
}
