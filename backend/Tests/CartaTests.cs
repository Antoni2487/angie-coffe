using System.Net;
using System.Net.Http.Json;
using AngieCoffe.Api.Contracts;

namespace AngieCoffe.Api.Tests;

public class CartaTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static ProductoGuardarRequest Prod(int categoriaId, string nombre = "Salchipapa", decimal precio = 12m, string? en = "Fries & hot dog") =>
        new(categoriaId, nombre, en, "Papas con hot dog.", null, precio, true);

    private static async Task<List<CategoriaAdminDto>> CartaAsync(HttpClient staff) =>
        await (await staff.GetAsync("/api/staff/carta")).LeerAsync<List<CategoriaAdminDto>>();

    private static async Task<CategoriaAdminDto> CrearCategoriaAsync(HttpClient staff, string nombre)
    {
        var r = await staff.PostAsJsonAsync("/api/staff/categorias", new CategoriaGuardarRequest(nombre, null), TestJson.Opciones);
        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        return await r.LeerAsync<CategoriaAdminDto>();
    }

    private async Task<List<CategoriaMenuDto>> MenuAsync() =>
        await (await factory.CrearCliente().GetAsync("/api/menu")).LeerAsync<List<CategoriaMenuDto>>();

    [Theory]
    [InlineData("GET", "/api/staff/carta")]
    [InlineData("POST", "/api/staff/categorias")]
    [InlineData("PUT", "/api/staff/categorias/1")]
    [InlineData("DELETE", "/api/staff/categorias/1")]
    [InlineData("PUT", "/api/staff/categorias/orden")]
    [InlineData("POST", "/api/staff/productos")]
    [InlineData("PUT", "/api/staff/productos/1")]
    [InlineData("DELETE", "/api/staff/productos/1")]
    public async Task Sin_token_401(string metodo, string url)
    {
        var req = new HttpRequestMessage(new HttpMethod(metodo), url) { Content = JsonContent.Create(new { }) };

        var r = await factory.CrearCliente().SendAsync(req);

        Assert.Equal(HttpStatusCode.Unauthorized, r.StatusCode);
    }

    [Fact]
    public async Task Carta_lista_categorias_en_orden_con_todos_los_campos()
    {
        var staff = await factory.CrearClienteStaffAsync();

        var carta = await CartaAsync(staff);

        Assert.Equal(carta.OrderBy(c => c.Orden).Select(c => c.Id), carta.Select(c => c.Id));
        var cafes = carta.First(c => c.NombreEs == "Cafés");
        var capu = cafes.Productos.Single(p => p.NombreEs == "Capuccino");
        Assert.Equal("Cappuccino", capu.NombreEn);
        Assert.Equal(9.00m, capu.Precio);
        Assert.Equal(cafes.Id, capu.CategoriaId);
        Assert.False(string.IsNullOrEmpty(capu.DescripcionEs));
    }

    [Fact]
    public async Task Crear_producto_aparece_en_la_carta_publica()
    {
        var staff = await factory.CrearClienteStaffAsync();
        var cat = await CrearCategoriaAsync(staff, "Parrilladas");

        var r = await staff.PostAsJsonAsync("/api/staff/productos", Prod(cat.Id), TestJson.Opciones);

        Assert.Equal(HttpStatusCode.Created, r.StatusCode);
        var creado = await r.LeerAsync<ProductoAdminDto>();
        Assert.Equal("Salchipapa", creado.NombreEs);
        var menu = await MenuAsync();
        var enMenu = menu.Single(c => c.Id == cat.Id).Productos.Single();
        Assert.Equal(creado.Id, enMenu.Id);
        Assert.Equal(12m, enMenu.Precio);
    }

    [Fact]
    public async Task Nombre_en_vacio_usa_el_nombre_en_espanol()
    {
        var staff = await factory.CrearClienteStaffAsync();
        var cat = await CrearCategoriaAsync(staff, "Otros");

        var r = await staff.PostAsJsonAsync("/api/staff/productos", Prod(cat.Id, "Mostrito", en: "  "), TestJson.Opciones);

        var p = await r.LeerAsync<ProductoAdminDto>();
        Assert.Equal("Mostrito", p.NombreEn);
        Assert.Equal("Otros", cat.NombreEn);
    }

    [Theory]
    [InlineData("", 10)]
    [InlineData("   ", 10)]
    [InlineData("Ok", 0)]
    [InlineData("Ok", -1)]
    [InlineData("Ok", 10.555)]
    [InlineData("Ok", 100000)]
    public async Task Producto_invalido_400(string nombre, double precio)
    {
        var staff = await factory.CrearClienteStaffAsync();
        var catId = (await CartaAsync(staff)).First().Id;

        var r = await staff.PostAsJsonAsync("/api/staff/productos", Prod(catId, nombre, (decimal)precio), TestJson.Opciones);

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("producto_invalido", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Producto_con_nombre_muy_largo_400()
    {
        var staff = await factory.CrearClienteStaffAsync();
        var catId = (await CartaAsync(staff)).First().Id;

        var r = await staff.PostAsJsonAsync("/api/staff/productos", Prod(catId, new string('a', 101)), TestJson.Opciones);

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
    }

    [Fact]
    public async Task Producto_en_categoria_inexistente_400()
    {
        var staff = await factory.CrearClienteStaffAsync();

        var r = await staff.PostAsJsonAsync("/api/staff/productos", Prod(99999), TestJson.Opciones);

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("categoria_no_encontrada", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Editar_producto_cambia_datos_y_categoria()
    {
        var staff = await factory.CrearClienteStaffAsync();
        var origen = await CrearCategoriaAsync(staff, "Temporal A");
        var destino = await CrearCategoriaAsync(staff, "Temporal B");
        var creado = await (await staff.PostAsJsonAsync("/api/staff/productos", Prod(origen.Id, "Hamburguesa"), TestJson.Opciones))
            .LeerAsync<ProductoAdminDto>();

        var r = await staff.PutAsJsonAsync($"/api/staff/productos/{creado.Id}",
            new ProductoGuardarRequest(destino.Id, "Hamburguesa clásica", "Classic burger", null, null, 15.50m, false), TestJson.Opciones);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var carta = await CartaAsync(staff);
        Assert.Empty(carta.Single(c => c.Id == origen.Id).Productos);
        var p = carta.Single(c => c.Id == destino.Id).Productos.Single();
        Assert.Equal("Hamburguesa clásica", p.NombreEs);
        Assert.Equal(15.50m, p.Precio);
        Assert.False(p.Disponible);
        Assert.Null(p.DescripcionEs);
    }

    [Fact]
    public async Task Editar_producto_inexistente_404()
    {
        var staff = await factory.CrearClienteStaffAsync();
        var catId = (await CartaAsync(staff)).First().Id;

        var r = await staff.PutAsJsonAsync("/api/staff/productos/99999", Prod(catId), TestJson.Opciones);

        Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
    }

    [Fact]
    public async Task Eliminar_producto_con_pedidos_lo_saca_de_la_carta_y_conserva_historial()
    {
        var staff = await factory.CrearClienteStaffAsync();
        var pedido = await factory.CrearPedidoAsync(1, ("Alfajor", 2));
        var id = await factory.ProductoIdAsync("Alfajor");

        var r = await staff.DeleteAsync($"/api/staff/productos/{id}");

        Assert.Equal(HttpStatusCode.NoContent, r.StatusCode);
        Assert.DoesNotContain((await CartaAsync(staff)).SelectMany(c => c.Productos), p => p.Id == id);
        Assert.DoesNotContain((await MenuAsync()).SelectMany(c => c.Productos), p => p.Id == id);
        var productosStaff = await (await staff.GetAsync("/api/staff/productos")).LeerAsync<List<ProductoStaffDto>>();
        Assert.DoesNotContain(productosStaff, p => p.Id == id);
        var activos = await (await staff.GetAsync("/api/staff/pedidos")).LeerAsync<List<PedidoStaffDto>>();
        Assert.Equal("Alfajor", activos.Single(p => p.Id == pedido.Id).Items.Single().NombreEs);
        var disp = await staff.PatchAsJsonAsync($"/api/staff/productos/{id}/disponibilidad", new DisponibilidadRequest(true), TestJson.Opciones);
        Assert.Equal(HttpStatusCode.NotFound, disp.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await staff.DeleteAsync($"/api/staff/productos/{id}")).StatusCode);
    }

    [Fact]
    public async Task Pedir_un_producto_eliminado_422()
    {
        var staff = await factory.CrearClienteStaffAsync();
        var id = await factory.ProductoIdAsync("Triple");
        await staff.DeleteAsync($"/api/staff/productos/{id}");

        var r = await factory.CrearCliente().PostPedidoAsync(
            new CrearPedidoRequest(await factory.CodigoMesaAsync(2), "es", null, [new ItemPedidoRequest(id, 1)]));

        Assert.Equal(HttpStatusCode.UnprocessableEntity, r.StatusCode);
        Assert.Equal("producto_no_disponible", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Editar_categoria_renombra()
    {
        var staff = await factory.CrearClienteStaffAsync();
        var cat = await CrearCategoriaAsync(staff, "Bebidas");

        var r = await staff.PutAsJsonAsync($"/api/staff/categorias/{cat.Id}", new CategoriaGuardarRequest("Jugos", "Juices"), TestJson.Opciones);

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var c = (await CartaAsync(staff)).Single(x => x.Id == cat.Id);
        Assert.Equal("Jugos", c.NombreEs);
        Assert.Equal("Juices", c.NombreEn);
    }

    [Fact]
    public async Task Categoria_sin_nombre_400()
    {
        var staff = await factory.CrearClienteStaffAsync();

        var r = await staff.PostAsJsonAsync("/api/staff/categorias", new CategoriaGuardarRequest(" ", null), TestJson.Opciones);

        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("categoria_invalida", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Nueva_categoria_va_al_final()
    {
        var staff = await factory.CrearClienteStaffAsync();

        var cat = await CrearCategoriaAsync(staff, "Al final");

        Assert.Equal(cat.Id, (await CartaAsync(staff)).Last().Id);
    }

    [Fact]
    public async Task Eliminar_categoria_con_productos_409_y_vacia_204()
    {
        var staff = await factory.CrearClienteStaffAsync();
        var cat = await CrearCategoriaAsync(staff, "Por borrar");
        var p = await (await staff.PostAsJsonAsync("/api/staff/productos", Prod(cat.Id, "Chancho"), TestJson.Opciones)).LeerAsync<ProductoAdminDto>();

        var conProductos = await staff.DeleteAsync($"/api/staff/categorias/{cat.Id}");
        await staff.DeleteAsync($"/api/staff/productos/{p.Id}");
        var vacia = await staff.DeleteAsync($"/api/staff/categorias/{cat.Id}");

        Assert.Equal(HttpStatusCode.Conflict, conProductos.StatusCode);
        Assert.Equal("categoria_con_productos", await conProductos.CodigoErrorAsync());
        Assert.Equal(HttpStatusCode.NoContent, vacia.StatusCode);
        Assert.DoesNotContain(await CartaAsync(staff), c => c.Id == cat.Id);
        Assert.Equal(HttpStatusCode.NotFound, (await staff.PutAsJsonAsync($"/api/staff/categorias/{cat.Id}",
            new CategoriaGuardarRequest("X", null), TestJson.Opciones)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await staff.PostAsJsonAsync("/api/staff/productos", Prod(cat.Id), TestJson.Opciones)).StatusCode);
    }

    [Fact]
    public async Task Reordenar_categorias_cambia_el_orden_de_la_carta_publica()
    {
        var staff = await factory.CrearClienteStaffAsync();
        var ids = (await CartaAsync(staff)).Select(c => c.Id).ToList();
        var invertido = Enumerable.Reverse(ids).ToList();

        var r = await staff.PutAsJsonAsync("/api/staff/categorias/orden", new OrdenCategoriasRequest(invertido), TestJson.Opciones);

        Assert.Equal(HttpStatusCode.NoContent, r.StatusCode);
        Assert.Equal(invertido, (await CartaAsync(staff)).Select(c => c.Id));
        var menuIds = (await MenuAsync()).Select(c => c.Id).ToList();
        Assert.Equal(invertido.Where(menuIds.Contains), menuIds);
        await staff.PutAsJsonAsync("/api/staff/categorias/orden", new OrdenCategoriasRequest(ids), TestJson.Opciones);
    }

    [Fact]
    public async Task Reordenar_con_ids_incompletos_400()
    {
        var staff = await factory.CrearClienteStaffAsync();
        var ids = (await CartaAsync(staff)).Select(c => c.Id).ToList();

        var faltan = await staff.PutAsJsonAsync("/api/staff/categorias/orden", new OrdenCategoriasRequest(ids.Skip(1).ToList()), TestJson.Opciones);
        var repetidos = await staff.PutAsJsonAsync("/api/staff/categorias/orden", new OrdenCategoriasRequest([.. ids, ids[0]]), TestJson.Opciones);

        Assert.Equal(HttpStatusCode.BadRequest, faltan.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, repetidos.StatusCode);
    }
}
