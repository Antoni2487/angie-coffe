using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace AngieCoffe.Api.Tests;

public static class TestJson
{
    public static readonly JsonSerializerOptions Opciones = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    public static async Task<T> LeerAsync<T>(this HttpResponseMessage r) =>
        (await r.Content.ReadFromJsonAsync<T>(Opciones))!;

    public static async Task<JsonElement> LeerJsonAsync(this HttpResponseMessage r) =>
        await r.Content.ReadFromJsonAsync<JsonElement>(Opciones);

    /// <summary>Lee el campo "codigo" del cuerpo de error.</summary>
    public static async Task<string?> CodigoErrorAsync(this HttpResponseMessage r) =>
        (await r.LeerJsonAsync()).GetProperty("codigo").GetString();
}
