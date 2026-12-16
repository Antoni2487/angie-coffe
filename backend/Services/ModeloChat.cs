using System.Text.Json;
using Anthropic;
using Anthropic.Exceptions;
using Anthropic.Models.Messages;

namespace AngieCoffe.Api.Services;

/// <summary>Un turno de la conversación tal como lo ve el modelo.</summary>
public record TurnoChat(bool EsCliente, string Texto);

/// <summary>Respuesta cruda del modelo: el JSON pedido, o null si el modelo se negó a responder.</summary>
public record RespuestaModelo(string? Json);

/// <summary>El modelo de lenguaje detrás de "Angie". Se reemplaza en las pruebas.</summary>
public interface IModeloChat
{
    bool Disponible { get; }
    Task<RespuestaModelo> ResponderAsync(string sistema, IReadOnlyList<TurnoChat> turnos, CancellationToken ct);
}

/// <summary>El modelo no está disponible ahora (sin clave, saturado o caído).</summary>
public class ModeloNoDisponibleException(string codigo, Exception? interna = null) : Exception(codigo, interna)
{
    public string Codigo { get; } = codigo;
}

/// <summary>Claude vía la API de Anthropic. La clave vive solo en el servidor (Chat:ApiKey o ANTHROPIC_API_KEY).</summary>
public class ClaudeModeloChat : IModeloChat
{
    private readonly AnthropicClient? _cliente;
    private readonly string _modelo;
    private readonly ILogger<ClaudeModeloChat> _log;

    // Salida estructurada: el modelo siempre devuelve el texto y los productos sugeridos (por id de la carta).
    private static readonly Dictionary<string, JsonElement> Esquema = new()
    {
        ["type"] = JsonSerializer.SerializeToElement("object"),
        ["properties"] = JsonSerializer.SerializeToElement(new
        {
            respuesta = new { type = "string" },
            productos = new
            {
                type = "array",
                items = new
                {
                    type = "object",
                    properties = new { id = new { type = "integer" }, cantidad = new { type = "integer" } },
                    required = new[] { "id", "cantidad" },
                    additionalProperties = false,
                },
            },
        }),
        ["required"] = JsonSerializer.SerializeToElement(new[] { "respuesta", "productos" }),
        ["additionalProperties"] = JsonSerializer.SerializeToElement(false),
    };

    public ClaudeModeloChat(IConfiguration config, ILogger<ClaudeModeloChat> log)
    {
        _log = log;
        _modelo = config["Chat:Modelo"] is { Length: > 0 } m ? m : "claude-haiku-5-5";
        var clave = config["Chat:ApiKey"] is { Length: > 0 } k ? k : Environment.GetEnvironmentVariable("ANTHROPIC_API_KEY");
        if (!string.IsNullOrWhiteSpace(clave))
            _cliente = new AnthropicClient { ApiKey = clave, Timeout = TimeSpan.FromSeconds(40) };
    }

    public bool Disponible => _cliente is not null;

    public async Task<RespuestaModelo> ResponderAsync(string sistema, IReadOnlyList<TurnoChat> turnos, CancellationToken ct)
    {
        if (_cliente is null) throw new ModeloNoDisponibleException("chat_no_disponible");

        var mensajes = new List<MessageParam>();
        foreach (var t in turnos)
            mensajes.Add(t.EsCliente ? new UserMessageParam { Content = t.Texto } : new AssistantMessageParam { Content = t.Texto });

        Message respuesta;
        try
        {
            respuesta = await _cliente.Messages.Create(new MessageCreateParams
            {
                Model = _modelo,
                MaxTokens = 2048,
                System = new List<TextBlockParam> { new() { Text = sistema, CacheControl = new CacheControlEphemeral() } },
                Messages = mensajes,
                // Respuestas cortas de mesero: poco razonamiento, menos espera.
                OutputConfig = new OutputConfig { Effort = Effort.Low, Format = new JsonOutputFormat { Schema = Esquema } },
            }, ct);
        }
        catch (AnthropicRateLimitException e)
        {
            _log.LogWarning(e, "Chat: límite de la API de Claude");
            throw new ModeloNoDisponibleException("chat_ocupado", e);
        }
        catch (AnthropicUnauthorizedException e)
        {
            _log.LogError(e, "Chat: la clave de la API de Claude no es válida");
            throw new ModeloNoDisponibleException("chat_no_disponible", e);
        }
        catch (AnthropicException e)
        {
            _log.LogError(e, "Chat: error al llamar a la API de Claude");
            throw new ModeloNoDisponibleException("chat_error", e);
        }

        if (respuesta.StopReason == "refusal") return new RespuestaModelo(null);
        var texto = string.Concat(respuesta.Content.Select(b => b.Value).OfType<TextBlock>().Select(t => t.Text));
        return new RespuestaModelo(texto);
    }
}
