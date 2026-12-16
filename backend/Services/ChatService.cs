using System.Globalization;
using System.Text;
using System.Text.Json;
using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace AngieCoffe.Api.Services;

/// <summary>
/// "Angie", la mesera virtual: conversa con el cliente y le sugiere productos reales de la carta.
/// El modelo solo puede proponer ids de productos disponibles; el servidor descarta cualquier otro.
/// No crea pedidos: el cliente decide y toca "Agregar".
/// </summary>
public class ChatService(AppDbContext db, IModeloChat modelo, RecomendacionService recomendaciones, ILogger<ChatService> log)
{
    public const int MensajesMaximos = 20;
    public const int TextoMaximo = 500;
    public const int ProductosMaximos = 4;

    public bool Disponible => modelo.Disponible;

    public async Task<Resultado<ChatRespuestaDto>> ResponderAsync(ChatRequest req, CancellationToken ct)
    {
        if (!modelo.Disponible)
            return new ErrorApi(StatusCodes.Status503ServiceUnavailable, "chat_no_disponible", "El asistente no está disponible.");

        var mensajes = req.Mensajes ?? [];
        if (mensajes.Count == 0 || mensajes.Count > MensajesMaximos)
            return ErrorApi.Invalido("mensajes_invalidos", $"La conversación debe tener entre 1 y {MensajesMaximos} mensajes.");
        if (mensajes.Any(m => string.IsNullOrWhiteSpace(m.Texto) || m.Texto.Length > TextoMaximo || m.Rol is not ("cliente" or "angie")))
            return ErrorApi.Invalido("mensajes_invalidos", $"Cada mensaje debe tener texto (máximo {TextoMaximo} caracteres) y rol cliente o angie.");
        if (mensajes[^1].Rol != "cliente")
            return ErrorApi.Invalido("mensajes_invalidos", "El último mensaje debe ser del cliente.");

        if (!await db.Mesas.AnyAsync(m => m.Codigo == req.CodigoMesa && m.Activa, ct))
            return ErrorApi.NoEncontrado("mesa_no_encontrada", "El código QR no corresponde a una mesa activa.");

        var ingles = string.Equals(req.Idioma?.Trim(), "en", StringComparison.OrdinalIgnoreCase);
        var categorias = await db.Categorias.AsNoTracking().Where(c => !c.Archivada)
            .OrderBy(c => c.Orden).ThenBy(c => c.Id)
            .Select(c => new
            {
                c.NombreEs, c.NombreEn,
                Productos = c.Productos.Where(p => p.Disponible && !p.Archivado).OrderBy(p => p.Id)
                    .Select(p => new ProductoMenuDto(p.Id, p.NombreEs, p.NombreEn, p.DescripcionEs, p.DescripcionEn, p.Precio, p.ImagenUrl))
                    .ToList()
            })
            .ToListAsync(ct);
        var disponibles = categorias.SelectMany(c => c.Productos).ToDictionary(p => p.Id);
        if (disponibles.Count == 0)
            return new ErrorApi(StatusCodes.Status503ServiceUnavailable, "chat_no_disponible", "No hay productos disponibles.");

        var carrito = (req.Carrito ?? []).Where(disponibles.ContainsKey).Distinct().ToList();
        var datos = await recomendaciones.SugerirAsync(carrito, ct);

        var sistema = Sistema(ingles, categorias.Select(c => (ingles ? c.NombreEn : c.NombreEs, c.Productos)).ToList(),
            datos.MasPedidos, carrito.Select(id => disponibles[id]).ToList(),
            datos.Sugeridos.Where(s => s.Motivo == "combina").Select(s => s.Producto).ToList());

        // La conversación que ve el modelo empieza por el cliente y alterna roles (el saludo inicial es solo de la interfaz).
        var turnos = new List<TurnoChat>();
        foreach (var m in mensajes.SkipWhile(m => m.Rol != "cliente"))
        {
            var esCliente = m.Rol == "cliente";
            if (turnos.Count > 0 && turnos[^1].EsCliente == esCliente)
                turnos[^1] = turnos[^1] with { Texto = turnos[^1].Texto + "\n" + m.Texto.Trim() };
            else
                turnos.Add(new TurnoChat(esCliente, m.Texto.Trim()));
        }

        RespuestaModelo crudo;
        try
        {
            crudo = await modelo.ResponderAsync(sistema, turnos, ct);
        }
        catch (ModeloNoDisponibleException e)
        {
            return new ErrorApi(e.Codigo == "chat_ocupado" ? StatusCodes.Status429TooManyRequests : StatusCodes.Status503ServiceUnavailable,
                e.Codigo, "El asistente no puede responder ahora.");
        }

        if (crudo.Json is null)
            return Resultado<ChatRespuestaDto>.Exito(new ChatRespuestaDto(ingles
                ? "Sorry, I can't help with that. I can recommend something from our menu!"
                : "Disculpa, en eso no puedo ayudarte. ¡Pero sí puedo recomendarte algo de la carta!", []));

        return Resultado<ChatRespuestaDto>.Exito(Interpretar(crudo.Json, disponibles, ingles));
    }

    /// <summary>Valida la salida del modelo: solo productos disponibles, cantidades entre 1 y 20, sin repetidos.</summary>
    private ChatRespuestaDto Interpretar(string json, Dictionary<int, ProductoMenuDto> disponibles, bool ingles)
    {
        try
        {
            using var doc = JsonDocument.Parse(json);
            var raiz = doc.RootElement;
            var texto = raiz.TryGetProperty("respuesta", out var r) && r.ValueKind == JsonValueKind.String ? r.GetString()!.Trim() : "";
            var productos = new List<ProductoSugeridoDto>();
            if (raiz.TryGetProperty("productos", out var lista) && lista.ValueKind == JsonValueKind.Array)
                foreach (var item in lista.EnumerateArray())
                {
                    if (!item.TryGetProperty("id", out var idJ) || !idJ.TryGetInt32(out var id) || !disponibles.TryGetValue(id, out var p)) continue;
                    if (productos.Any(x => x.Producto.Id == id) || productos.Count >= ProductosMaximos) continue;
                    var cantidad = item.TryGetProperty("cantidad", out var cJ) && cJ.TryGetInt32(out var c) ? Math.Clamp(c, 1, PedidoService.CantidadMaxima) : 1;
                    productos.Add(new ProductoSugeridoDto(p, cantidad));
                }
            if (texto.Length == 0)
                texto = ingles ? "Here are some ideas from our menu:" : "Te dejo algunas ideas de la carta:";
            return new ChatRespuestaDto(texto, productos);
        }
        catch (JsonException e)
        {
            log.LogWarning(e, "Chat: el modelo devolvió JSON inválido");
            return new ChatRespuestaDto(ingles ? "Sorry, could you say that again?" : "Perdona, ¿me lo repites?", []);
        }
    }

    private static string Sistema(bool ingles, List<(string Nombre, List<ProductoMenuDto> Productos)> carta,
        List<ProductoMenuDto> masPedidos, List<ProductoMenuDto> carrito, List<ProductoMenuDto> combinan)
    {
        var pe = CultureInfo.InvariantCulture;
        string Nombre(ProductoMenuDto p) => ingles ? p.NombreEn : p.NombreEs;
        var sb = new StringBuilder();
        sb.AppendLine("""
            Eres Angie, la mesera virtual de Angie Coffee, una cafetería y fast food en Perú. Atiendes a clientes que escanearon el código QR de su mesa.

            Tu trabajo:
            - Ayudar a elegir: recomendar productos de la carta según lo que el cliente pide (gustos, presupuesto, cuántas personas son, algo dulce o salado, frío o caliente).
            - Sugerir con naturalidad algo que acompañe bien lo que ya eligió, sin insistir.
            - Responder dudas sobre los productos usando solo la información de la carta.

            Reglas:
            - Recomienda únicamente productos de la carta de abajo, con su precio exacto en soles (S/). Si algo no está en la carta, dilo y ofrece una alternativa que sí esté.
            - No inventes ingredientes, alérgenos, promociones, horarios ni tiempos de espera. Si no sabes algo, sugiere preguntarle al personal.
            - Tú no tomas el pedido ni cobras: el cliente agrega los productos con el botón "Agregar" y luego envía su pedido.
            - Responde breve y cálido: una a tres oraciones, sin listas largas ni markdown.
            - Si el cliente habla de algo que no tiene que ver con la cafetería, responde con amabilidad y vuelve a la carta.
            - En "productos" pon los productos que mencionas en tu respuesta (máximo 4), con su id de la carta y la cantidad sugerida (por ejemplo, una por persona). Si no recomiendas nada, deja la lista vacía.
            """);
        sb.AppendLine(ingles
            ? "- Write your reply in English and use the English product names."
            : "- Responde en español peruano, tuteando, con los nombres en español.");
        sb.AppendLine();
        sb.AppendLine("CARTA (id · producto · precio · descripción):");
        foreach (var (cat, productos) in carta.Where(c => c.Productos.Count > 0))
        {
            sb.AppendLine($"[{cat}]");
            foreach (var p in productos)
            {
                var desc = ingles ? p.DescripcionEn : p.DescripcionEs;
                sb.AppendLine($"{p.Id} · {Nombre(p)} · S/ {p.Precio.ToString("0.00", pe)}{(string.IsNullOrWhiteSpace(desc) ? "" : " · " + desc)}");
            }
        }
        if (masPedidos.Count > 0)
            sb.AppendLine().AppendLine("Lo más pedido últimamente: " + string.Join(", ", masPedidos.Select(Nombre)) + ".");
        if (carrito.Count > 0)
            sb.AppendLine().AppendLine("El cliente ya tiene en su pedido: " + string.Join(", ", carrito.Select(Nombre)) + ". No se lo vuelvas a recomendar.");
        if (combinan.Count > 0)
            sb.AppendLine("Otros clientes suelen acompañarlo con: " + string.Join(", ", combinan.Select(Nombre)) + ".");
        return sb.ToString();
    }
}
