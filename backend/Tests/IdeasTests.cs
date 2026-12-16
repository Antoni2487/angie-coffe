using System.Net;
using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Tests;

public class IdeasTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    // 2026-03-10 22:00 UTC = 17:00 en Lima.
    private static readonly DateTime Dia = new(2026, 3, 10, 22, 0, 0, DateTimeKind.Utc);

    private async Task<List<IdeaDto>> IdeasAsync()
    {
        var staff = await factory.CrearClienteStaffAsync();
        var r = await staff.GetAsync("/api/staff/ideas?desde=2026-03-10&hasta=2026-03-10");
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        return await r.LeerAsync<List<IdeaDto>>();
    }

    [Fact]
    public async Task Pocos_pedidos_da_un_solo_aviso()
    {
        await factory.InsertarPedidoAsync(new DateTime(2026, 3, 10, 15, 0, 0, DateTimeKind.Utc).AddDays(-30), EstadoPedido.Entregado, [("Capuccino", 1)]);

        var ideas = await (await (await factory.CrearClienteStaffAsync()).GetAsync("/api/staff/ideas?desde=2026-02-08&hasta=2026-02-08")).LeerAsync<List<IdeaDto>>();

        Assert.Single(ideas);
        Assert.Equal("info", ideas[0].Tipo);
    }

    [Fact]
    public async Task Sugiere_combo_hora_pico_productos_quietos_cancelaciones_y_valoracion()
    {
        for (var i = 0; i < 6; i++)
            await factory.InsertarPedidoAsync(Dia.AddMinutes(i), EstadoPedido.Entregado, [("Capuccino", 1), ("Cheesecake de maracuyá", 1)], puntaje: 5);
        for (var i = 0; i < 4; i++)
            await factory.InsertarPedidoAsync(Dia.AddHours(-3), EstadoPedido.Entregado, [("Americano", 1)]);
        await factory.InsertarPedidoAsync(Dia, EstadoPedido.Cancelado, [("Espresso", 1)]);
        await factory.InsertarPedidoAsync(Dia, EstadoPedido.Cancelado, [("Espresso", 1)]);
        using (var scope = factory.CrearScope())
        {
            var db = factory.Db(scope);
            var d = await db.PedidoDetalles.FirstAsync(x => x.Producto!.NombreEs == "Cheesecake de maracuyá");
            d.Recomendado = true;
            await db.SaveChangesAsync();
        }

        var ideas = await IdeasAsync();

        Assert.Contains(ideas, i => i.Tipo == "oportunidad" && i.Titulo == "Arma un combo: Capuccino + Cheesecake de maracuyá" && i.Detalle.Contains("6 pedidos"));
        Assert.Contains(ideas, i => i.Titulo == "Tu hora más fuerte es de 17:00 a 18:00");
        var quietos = Assert.Single(ideas, i => i.Titulo.Contains("no se vendi"));
        Assert.Contains("Espresso", quietos.Detalle); // los cancelados no cuentan como venta
        Assert.DoesNotContain("Capuccino", quietos.Detalle);
        Assert.Contains(ideas, i => i.Tipo == "alerta" && i.Titulo == "Se cancela el 17% de los pedidos");
        Assert.Contains(ideas, i => i.Tipo == "logro" && i.Titulo.Contains("5.0 de 5"));
        Assert.Contains(ideas, i => i.Titulo.Contains("recomendaciones", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task Requiere_sesion_del_personal()
    {
        var r = await factory.CrearCliente().GetAsync("/api/staff/ideas");
        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
    }
}
