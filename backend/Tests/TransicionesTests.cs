using AngieCoffe.Api.Domain;
using AngieCoffe.Api.Services;

namespace AngieCoffe.Api.Tests;

public class TransicionesTests
{
    private static readonly HashSet<(EstadoPedido, EstadoPedido)> Validas =
    [
        (EstadoPedido.Pendiente, EstadoPedido.EnPreparacion),
        (EstadoPedido.Pendiente, EstadoPedido.Cancelado),
        (EstadoPedido.EnPreparacion, EstadoPedido.Listo),
        (EstadoPedido.EnPreparacion, EstadoPedido.Cancelado),
        (EstadoPedido.Listo, EstadoPedido.Entregado),
    ];

    public static TheoryData<EstadoPedido, EstadoPedido> TodosLosPares()
    {
        var data = new TheoryData<EstadoPedido, EstadoPedido>();
        foreach (var a in Enum.GetValues<EstadoPedido>())
        foreach (var b in Enum.GetValues<EstadoPedido>())
            data.Add(a, b);
        return data;
    }

    [Theory]
    [MemberData(nameof(TodosLosPares))]
    public void Solo_las_transiciones_del_diagrama_son_validas(EstadoPedido desde, EstadoPedido hacia) =>
        Assert.Equal(Validas.Contains((desde, hacia)), TransicionesPedido.EsValida(desde, hacia));
}
