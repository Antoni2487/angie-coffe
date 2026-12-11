using System.Net;
using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Domain;

namespace AngieCoffe.Api.Tests;

public class MetricasTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private async Task<MetricasDto> MetricasAsync(string desde, string hasta)
    {
        var staff = await factory.CrearClienteStaffAsync();
        var r = await staff.GetAsync($"/api/staff/metricas?desde={desde}&hasta={hasta}");
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        return await r.LeerAsync<MetricasDto>();
    }

    [Fact]
    public async Task Metricas_basicas()
    {
        // 2026-02-02 15:00 UTC = 10:00 en Lima.
        var dia = new DateTime(2026, 2, 2, 15, 0, 0, DateTimeKind.Utc);
        await factory.InsertarPedidoAsync(dia, EstadoPedido.Entregado, [("Americano", 1), ("Espresso", 0 + 1)], puntaje: 4); // 13
        await factory.InsertarPedidoAsync(dia, EstadoPedido.Entregado, [("Capuccino", 2), ("Espresso", 1)], puntaje: 5);   // 24
        await factory.InsertarPedidoAsync(dia.AddHours(2), EstadoPedido.Pendiente, [("Capuccino", 1), ("Cheesecake de maracuyá", 2)]); // 33
        await factory.InsertarPedidoAsync(dia, EstadoPedido.Cancelado, [("Croissant de jamón y queso", 6)]); // 96, no cuenta

        var m = await MetricasAsync("2026-02-02", "2026-02-02");

        Assert.Equal(3, m.TotalPedidos);
        Assert.Equal(70.00m, m.VentasTotales);
        Assert.Equal(23.33m, m.TicketPromedio);
        Assert.Equal(4.5, m.PuntajePromedio);
        Assert.Equal(2, m.TotalValoraciones);
        Assert.Equal("Capuccino", m.TopProductos[0].Nombre);
        Assert.Equal(3, m.TopProductos[0].Cantidad);
        Assert.DoesNotContain(m.TopProductos, t => t.Nombre == "Croissant de jamón y queso");
        Assert.True(m.TopProductos.Count <= 5);
        Assert.Equal(m.TopProductos.OrderByDescending(t => t.Cantidad).Select(t => t.Cantidad), m.TopProductos.Select(t => t.Cantidad));
        Assert.Equal([new PedidosHoraDto(10, 2), new PedidosHoraDto(12, 1)], m.PedidosPorHora);
    }

    [Fact]
    public async Task Sin_datos()
    {
        var m = await MetricasAsync("2020-01-01", "2020-01-31");

        Assert.Equal(0, m.TotalPedidos);
        Assert.Equal(0m, m.VentasTotales);
        Assert.Equal(0m, m.TicketPromedio);
        Assert.Null(m.PuntajePromedio);
        Assert.Equal(0, m.TotalValoraciones);
        Assert.Empty(m.TopProductos);
        Assert.Empty(m.PedidosPorHora);
    }

    [Fact]
    public async Task Zona_horaria_Lima()
    {
        // 04:30 UTC del 11 de marzo = 23:30 del 10 de marzo en Lima.
        await factory.InsertarPedidoAsync(new DateTime(2026, 3, 11, 4, 30, 0, DateTimeKind.Utc), EstadoPedido.Entregado, [("Alfajor", 1)]);

        var dia10 = await MetricasAsync("2026-03-10", "2026-03-10");
        var dia11 = await MetricasAsync("2026-03-11", "2026-03-11");

        Assert.Equal(1, dia10.TotalPedidos);
        Assert.Equal([new PedidosHoraDto(23, 1)], dia10.PedidosPorHora);
        Assert.Equal(0, dia11.TotalPedidos);
    }

    [Fact]
    public async Task Rango_invertido_400()
    {
        var staff = await factory.CrearClienteStaffAsync();

        var r = await staff.GetAsync("/api/staff/metricas?desde=2026-02-10&hasta=2026-02-01");

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("rango_invalido", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Sin_rango_usa_hoy()
    {
        await factory.CrearPedidoAsync(5, ("Espresso", 1));

        var staff = await factory.CrearClienteStaffAsync();
        var m = await (await staff.GetAsync("/api/staff/metricas")).LeerAsync<MetricasDto>();

        Assert.True(m.TotalPedidos >= 1);
    }
}
