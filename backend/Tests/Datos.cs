using System.Net.Http.Json;
using AngieCoffe.Api.Contracts;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Tests;

/// <summary>Atajos para obtener datos sembrados y crear pedidos en las pruebas.</summary>
public static class Datos
{
    public static async Task<string> CodigoMesaAsync(this ApiFactory f, int numero)
    {
        using var scope = f.CrearScope();
        return (await f.Db(scope).Mesas.SingleAsync(m => m.Numero == numero)).Codigo;
    }

    public static async Task<int> ProductoIdAsync(this ApiFactory f, string nombreEs)
    {
        using var scope = f.CrearScope();
        return (await f.Db(scope).Productos.SingleAsync(p => p.NombreEs == nombreEs)).Id;
    }

    public static Task<HttpResponseMessage> PostPedidoAsync(this HttpClient c, CrearPedidoRequest req) =>
        c.PostAsJsonAsync("/api/pedidos", req, TestJson.Opciones);

    /// <summary>Crea un pedido válido (1 Capuccino en la mesa indicada) y devuelve la respuesta.</summary>
    public static async Task<PedidoCreadoDto> CrearPedidoAsync(this ApiFactory f, int mesa = 1, params (string nombre, int cantidad)[] items)
    {
        if (items.Length == 0) items = [("Capuccino", 1)];
        var lista = new List<ItemPedidoRequest>();
        foreach (var (nombre, cantidad) in items)
            lista.Add(new ItemPedidoRequest(await f.ProductoIdAsync(nombre), cantidad));
        var r = await f.CrearCliente().PostPedidoAsync(new CrearPedidoRequest(await f.CodigoMesaAsync(mesa), "es", null, lista));
        r.EnsureSuccessStatusCode();
        return await r.LeerAsync<PedidoCreadoDto>();
    }
}

public static class DatosPedido
{
    public static async Task FijarEstadoAsync(this ApiFactory f, int pedidoId, AngieCoffe.Api.Domain.EstadoPedido estado)
    {
        using var scope = f.CrearScope();
        var db = f.Db(scope);
        var p = await db.Pedidos.SingleAsync(x => x.Id == pedidoId);
        p.Estado = estado;
        await db.SaveChangesAsync();
    }

    public static Task<HttpResponseMessage> ValorarAsync(this HttpClient c, int id, ValoracionRequest req) =>
        c.PostAsJsonAsync($"/api/pedidos/{id}/valoracion", req, TestJson.Opciones);
}

public static class DatosStaff
{
    public static Task<HttpResponseMessage> LoginAsync(this HttpClient c, string usuario, string password) =>
        c.PostAsJsonAsync("/api/auth/login", new LoginRequest(usuario, password), TestJson.Opciones);

    /// <summary>Cliente HTTP con el Bearer del personal ya puesto.</summary>
    public static async Task<HttpClient> CrearClienteStaffAsync(this ApiFactory f)
    {
        var c = f.CrearCliente();
        var r = await c.LoginAsync(ApiFactory.StaffUsuario, ApiFactory.StaffPassword);
        r.EnsureSuccessStatusCode();
        var login = await r.LeerAsync<LoginResponse>();
        c.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", login.Token);
        return c;
    }

    public static Task<HttpResponseMessage> CambiarEstadoAsync(this HttpClient c, int id, string estado) =>
        c.PatchAsJsonAsync($"/api/staff/pedidos/{id}/estado", new CambiarEstadoRequest(estado), TestJson.Opciones);
}

public static class DatosMetricas
{
    /// <summary>Inserta un pedido directamente en la BD con fecha (UTC) y estado dados.</summary>
    public static async Task<int> InsertarPedidoAsync(this ApiFactory f, DateTime creadoUtc, AngieCoffe.Api.Domain.EstadoPedido estado,
        (string nombre, int cantidad)[] items, int? puntaje = null, string? comentario = null, string? nota = null, int mesa = 1)
    {
        using var scope = f.CrearScope();
        var db = f.Db(scope);
        var mesaId = (await db.Mesas.SingleAsync(m => m.Numero == mesa)).Id;
        var pedido = new AngieCoffe.Api.Domain.Pedido
        {
            MesaId = mesaId, Estado = estado, Nota = nota, Idioma = "es", TokenSeguimiento = Guid.NewGuid().ToString("N"),
            CreadoEn = creadoUtc, ActualizadoEn = creadoUtc
        };
        foreach (var (nombre, cantidad) in items)
        {
            var p = await db.Productos.SingleAsync(x => x.NombreEs == nombre);
            pedido.Detalles.Add(new AngieCoffe.Api.Domain.PedidoDetalle
                { ProductoId = p.Id, Cantidad = cantidad, PrecioUnitario = p.Precio, Subtotal = p.Precio * cantidad });
        }
        pedido.Total = pedido.Detalles.Sum(d => d.Subtotal);
        if (puntaje is not null)
            pedido.Valoracion = new AngieCoffe.Api.Domain.Valoracion { Puntaje = puntaje.Value, Comentario = comentario, CreadoEn = creadoUtc };
        db.Pedidos.Add(pedido);
        await db.SaveChangesAsync();
        return pedido.Id;
    }
}
