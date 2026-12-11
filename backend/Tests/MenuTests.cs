using System.Net;
using AngieCoffe.Api.Contracts;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Tests;

public class MenuTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private async Task<string> CodigoMesaAsync(int numero)
    {
        using var scope = factory.CrearScope();
        return (await factory.Db(scope).Mesas.SingleAsync(m => m.Numero == numero)).Codigo;
    }

    [Fact]
    public async Task Mesa_valida_devuelve_numero()
    {
        var r = await factory.CrearCliente().GetAsync($"/api/mesas/{await CodigoMesaAsync(1)}");

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Equal(1, (await r.LeerAsync<MesaPublicaDto>()).Numero);
    }

    [Fact]
    public async Task Mesa_inexistente_404()
    {
        var r = await factory.CrearCliente().GetAsync("/api/mesas/noexiste");

        Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
        Assert.Equal("mesa_no_encontrada", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Mesa_inactiva_404()
    {
        string codigo;
        using (var scope = factory.CrearScope())
        {
            var db = factory.Db(scope);
            var mesa = await db.Mesas.SingleAsync(m => m.Numero == 6);
            mesa.Activa = false;
            await db.SaveChangesAsync();
            codigo = mesa.Codigo;
        }

        var r = await factory.CrearCliente().GetAsync($"/api/mesas/{codigo}");

        Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
        Assert.Equal("mesa_no_encontrada", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Menu_ordenado_y_solo_disponibles()
    {
        int agotadoId;
        using (var scope = factory.CrearScope())
        {
            var db = factory.Db(scope);
            var cafe = await db.Productos.FirstAsync(p => p.NombreEs == "Capuccino");
            cafe.Disponible = false;
            agotadoId = cafe.Id;
            // Categoría "Salados" completamente agotada → no debe aparecer.
            await db.Productos.Where(p => p.Categoria!.NombreEs == "Salados")
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Disponible, false));
            await db.SaveChangesAsync();
        }

        var r = await factory.CrearCliente().GetAsync("/api/menu");

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var menu = await r.LeerAsync<List<CategoriaMenuDto>>();
        Assert.Equal(["Cafés", "Bebidas frías", "Postres"], menu.Select(c => c.NombreEs));
        Assert.Equal("Coffee", menu[0].NombreEn);
        Assert.DoesNotContain(menu.SelectMany(c => c.Productos), p => p.Id == agotadoId);
        Assert.Equal(3, menu[0].Productos.Count);
        var espresso = menu[0].Productos.Single(p => p.NombreEs == "Espresso");
        Assert.Equal(6.00m, espresso.Precio);
        Assert.False(string.IsNullOrEmpty(espresso.DescripcionEn));
    }
}
