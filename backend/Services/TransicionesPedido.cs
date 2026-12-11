using AngieCoffe.Api.Domain;

namespace AngieCoffe.Api.Services;

/// <summary>Máquina de estados del pedido (ver docs/ARQUITECTURA.md).</summary>
public static class TransicionesPedido
{
    private static readonly Dictionary<EstadoPedido, EstadoPedido[]> Siguientes = new()
    {
        [EstadoPedido.Pendiente] = [EstadoPedido.EnPreparacion, EstadoPedido.Cancelado],
        [EstadoPedido.EnPreparacion] = [EstadoPedido.Listo, EstadoPedido.Cancelado],
        [EstadoPedido.Listo] = [EstadoPedido.Entregado],
        [EstadoPedido.Entregado] = [],
        [EstadoPedido.Cancelado] = [],
    };

    public static bool EsValida(EstadoPedido desde, EstadoPedido hacia) =>
        Siguientes.TryGetValue(desde, out var s) && s.Contains(hacia);
}
