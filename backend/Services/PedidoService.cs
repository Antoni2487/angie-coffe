using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Data;
using AngieCoffe.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Services;

public class PedidoService(AppDbContext db, TimeProvider reloj)
{
    public const int CantidadMaxima = 20;
    public const int LineasMaximas = 30;
    public const int NotaMaxima = 200;

    public async Task<Resultado<PedidoCreadoDto>> CrearAsync(CrearPedidoRequest req, CancellationToken ct)
    {
        if (req.Items is null || req.Items.Count == 0)
            return ErrorApi.Invalido("items_vacios", "El pedido no tiene productos.");

        if (req.Items.Any(i => i.Cantidad <= 0 || i.Cantidad > CantidadMaxima))
            return CantidadInvalida();

        // Un mismo producto repetido se suma en una sola línea.
        var items = req.Items
            .GroupBy(i => i.ProductoId)
            .Select(g => (ProductoId: g.Key, Cantidad: g.Sum(i => i.Cantidad)))
            .ToList();
        if (items.Count > LineasMaximas || items.Any(i => i.Cantidad > CantidadMaxima))
            return CantidadInvalida();

        var nota = string.IsNullOrWhiteSpace(req.Nota) ? null : req.Nota.Trim();
        if (nota is { Length: > NotaMaxima })
            return ErrorApi.Invalido("nota_invalida", $"La nota no puede superar {NotaMaxima} caracteres.");

        var mesa = await db.Mesas.FirstOrDefaultAsync(m => m.Codigo == req.CodigoMesa && m.Activa, ct);
        if (mesa is null)
            return ErrorApi.NoEncontrado("mesa_no_encontrada", "El código QR no corresponde a una mesa activa.");

        var ids = items.Select(i => i.ProductoId).ToList();
        var productos = await db.Productos.Where(p => ids.Contains(p.Id)).ToDictionaryAsync(p => p.Id, ct);
        var faltante = items.FirstOrDefault(i => !productos.TryGetValue(i.ProductoId, out var p) || !p.Disponible);
        if (faltante != default)
            return new ErrorApi(StatusCodes.Status422UnprocessableEntity, "producto_no_disponible",
                "Uno de los productos ya no está disponible.", faltante.ProductoId);

        var ahora = reloj.GetUtcNow().UtcDateTime;
        var pedido = new Pedido
        {
            MesaId = mesa.Id,
            Estado = EstadoPedido.Pendiente,
            Nota = nota,
            Idioma = string.Equals(req.Idioma?.Trim(), "en", StringComparison.OrdinalIgnoreCase) ? "en" : "es",
            TokenSeguimiento = Seguridad.TokenHex(16),
            CreadoEn = ahora,
            ActualizadoEn = ahora,
            Detalles = items.Select(i =>
            {
                var precio = productos[i.ProductoId].Precio;
                return new PedidoDetalle
                {
                    ProductoId = i.ProductoId,
                    Cantidad = i.Cantidad,
                    PrecioUnitario = precio,
                    Subtotal = precio * i.Cantidad
                };
            }).ToList()
        };
        pedido.Total = pedido.Detalles.Sum(d => d.Subtotal);

        db.Pedidos.Add(pedido);
        await db.SaveChangesAsync(ct);

        return Resultado<PedidoCreadoDto>.Exito(
            new PedidoCreadoDto(pedido.Id, mesa.Numero, pedido.Estado, pedido.Total, pedido.TokenSeguimiento));
    }

    private static ErrorApi CantidadInvalida() =>
        ErrorApi.Invalido("cantidad_invalida", $"Cada producto debe tener entre 1 y {CantidadMaxima} unidades.");
}
