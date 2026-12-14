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
        var faltante = items.FirstOrDefault(i => !productos.TryGetValue(i.ProductoId, out var p) || !p.Disponible || p.Archivado);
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

    public const int ComentarioMaximo = 500;

    public async Task<Resultado<EstadoPedidoDto>> ObtenerEstadoAsync(int id, string? token, CancellationToken ct)
    {
        var pedido = await CargarConTokenAsync(id, token, ct);
        if (pedido is null) return PedidoNoEncontrado();

        var dto = await db.Pedidos.AsNoTracking()
            .Where(p => p.Id == id)
            .Select(p => new EstadoPedidoDto(
                p.Id, p.Mesa!.Numero, p.Estado, p.Total, p.Nota, p.CreadoEn, p.ActualizadoEn,
                p.Detalles.OrderBy(d => d.Id).Select(d => new LineaPedidoDto(
                    d.ProductoId, d.Producto!.NombreEs, d.Producto.NombreEn, d.Cantidad, d.PrecioUnitario, d.Subtotal)).ToList(),
                p.Valoracion != null))
            .SingleAsync(ct);
        return Resultado<EstadoPedidoDto>.Exito(dto);
    }

    public async Task<Resultado<bool>> ValorarAsync(int id, ValoracionRequest req, CancellationToken ct)
    {
        var pedido = await CargarConTokenAsync(id, req.Token, ct);
        if (pedido is null) return PedidoNoEncontrado();

        if (req.Puntaje is < 1 or > 5)
            return ErrorApi.Invalido("puntaje_invalido", "El puntaje debe estar entre 1 y 5.");
        var comentario = string.IsNullOrWhiteSpace(req.Comentario) ? null : req.Comentario.Trim();
        if (comentario is { Length: > ComentarioMaximo })
            return ErrorApi.Invalido("comentario_invalido", $"El comentario no puede superar {ComentarioMaximo} caracteres.");

        if (pedido.Estado is not (EstadoPedido.Listo or EstadoPedido.Entregado))
            return ErrorApi.Conflicto("pedido_no_valorable", "Solo se puede valorar un pedido listo o entregado.");
        if (await db.Valoraciones.AnyAsync(v => v.PedidoId == id, ct))
            return YaValorado();

        db.Valoraciones.Add(new Valoracion
        {
            PedidoId = id,
            Puntaje = req.Puntaje,
            Comentario = comentario,
            CreadoEn = reloj.GetUtcNow().UtcDateTime
        });
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (ex.InnerException is Npgsql.PostgresException { SqlState: Npgsql.PostgresErrorCodes.UniqueViolation })
        {
            return YaValorado(); // dos envíos simultáneos
        }
        return Resultado<bool>.Exito(true);
    }

    public async Task<List<PedidoStaffDto>> ListarActivosAsync(CancellationToken ct) =>
        await db.Pedidos.AsNoTracking()
            .Where(p => p.Estado != EstadoPedido.Entregado && p.Estado != EstadoPedido.Cancelado)
            .OrderBy(p => p.CreadoEn).ThenBy(p => p.Id)
            .Select(ProyeccionStaff)
            .ToListAsync(ct);

    public async Task<Resultado<PedidoStaffDto>> CambiarEstadoAsync(int id, string? estado, CancellationToken ct)
    {
        // Solo nombres exactos del enum: se rechazan números ("1"), combinaciones ("A,B") y vacíos.
        var nombre = Enum.GetNames<EstadoPedido>()
            .FirstOrDefault(n => string.Equals(n, estado?.Trim(), StringComparison.OrdinalIgnoreCase));
        if (nombre is null)
            return ErrorApi.Invalido("estado_invalido", "Estado desconocido.");
        var nuevo = Enum.Parse<EstadoPedido>(nombre);

        var pedido = await db.Pedidos.FirstOrDefaultAsync(p => p.Id == id, ct);
        if (pedido is null) return PedidoNoEncontrado();

        if (!TransicionesPedido.EsValida(pedido.Estado, nuevo))
            return TransicionInvalida(pedido.Estado, nuevo);

        pedido.Estado = nuevo;
        pedido.ActualizadoEn = reloj.GetUtcNow().UtcDateTime;
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            // Otro dispositivo cambió el pedido entre la lectura y la escritura.
            return ErrorApi.Conflicto("transicion_invalida", "El pedido fue actualizado por otra persona. Recarga la lista.");
        }

        var dto = await db.Pedidos.AsNoTracking().Where(p => p.Id == id).Select(ProyeccionStaff).SingleAsync(ct);
        return Resultado<PedidoStaffDto>.Exito(dto);
    }

    private static readonly System.Linq.Expressions.Expression<Func<Pedido, PedidoStaffDto>> ProyeccionStaff = p =>
        new PedidoStaffDto(p.Id, p.Mesa!.Numero, p.Estado, p.Total, p.Nota, p.Idioma, p.CreadoEn, p.ActualizadoEn,
            p.Detalles.OrderBy(d => d.Id).Select(d => new LineaPedidoDto(
                d.ProductoId, d.Producto!.NombreEs, d.Producto.NombreEn, d.Cantidad, d.PrecioUnitario, d.Subtotal)).ToList());

    private static ErrorApi TransicionInvalida(EstadoPedido desde, EstadoPedido hacia) =>
        ErrorApi.Conflicto("transicion_invalida", $"No se puede pasar de {desde} a {hacia}.");

    /// <summary>Devuelve el pedido solo si el token de seguimiento coincide.</summary>
    private async Task<Pedido?> CargarConTokenAsync(int id, string? token, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(token)) return null;
        var pedido = await db.Pedidos.AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, ct);
        if (pedido is null) return null;
        var esperado = System.Text.Encoding.UTF8.GetBytes(pedido.TokenSeguimiento);
        var recibido = System.Text.Encoding.UTF8.GetBytes(token);
        return System.Security.Cryptography.CryptographicOperations.FixedTimeEquals(esperado, recibido) ? pedido : null;
    }

    private static ErrorApi PedidoNoEncontrado() =>
        ErrorApi.NoEncontrado("pedido_no_encontrado", "No encontramos ese pedido.");

    private static ErrorApi YaValorado() =>
        ErrorApi.Conflicto("ya_valorado", "Este pedido ya fue valorado.");

    private static ErrorApi CantidadInvalida() =>
        ErrorApi.Invalido("cantidad_invalida", $"Cada producto debe tener entre 1 y {CantidadMaxima} unidades.");
}
