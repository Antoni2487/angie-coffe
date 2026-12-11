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
