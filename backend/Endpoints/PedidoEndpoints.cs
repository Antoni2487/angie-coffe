using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Services;

namespace AngieCoffe.Api.Endpoints;

public static class PedidoEndpoints
{
    public const string PoliticaPedidos = "pedidos";

    public static RouteGroupBuilder MapPedidoEndpoints(this RouteGroupBuilder api)
    {
        api.MapPost("/pedidos", async (CrearPedidoRequest req, PedidoService servicio, CancellationToken ct) =>
        {
            var r = await servicio.CrearAsync(req, ct);
            return r.Ok
                ? Results.Created($"/api/pedidos/{r.Valor!.Id}/estado", r.Valor)
                : r.Error!.ToResult();
        }).RequireRateLimiting(PoliticaPedidos);

        api.MapGet("/pedidos/{id:int}/estado", async (int id, string? token, PedidoService servicio, CancellationToken ct) =>
        {
            var r = await servicio.ObtenerEstadoAsync(id, token, ct);
            return r.Ok ? Results.Ok(r.Valor) : r.Error!.ToResult();
        });

        api.MapPost("/pedidos/{id:int}/valoracion", async (int id, ValoracionRequest req, PedidoService servicio, CancellationToken ct) =>
        {
            var r = await servicio.ValorarAsync(id, req, ct);
            return r.Ok ? Results.NoContent() : r.Error!.ToResult();
        });

        api.MapPost("/pedidos/{id:int}/cancelar", async (int id, CancelarPedidoRequest req, PedidoService servicio, CancellationToken ct) =>
        {
            var r = await servicio.CancelarAsync(id, req.Token, ct);
            return r.Ok ? Results.Ok(r.Valor) : r.Error!.ToResult();
        });

        api.MapPost("/pedidos/{id:int}/cuenta", async (int id, PedirCuentaRequest req, PedidoService servicio, CancellationToken ct) =>
        {
            var r = await servicio.PedirCuentaAsync(id, req, ct);
            return r.Ok ? Results.Ok(r.Valor) : r.Error!.ToResult();
        });

        return api;
    }
}
