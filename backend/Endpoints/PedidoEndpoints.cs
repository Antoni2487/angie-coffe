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

        return api;
    }
}
