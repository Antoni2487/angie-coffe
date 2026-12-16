using System.Net;
using System.Net.Http.Json;
using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace AngieCoffe.Api.Tests;

/// <summary>Modelo falso: guarda lo que recibió y devuelve lo que la prueba indique.</summary>
public class ModeloFalso : IModeloChat
{
    public bool Disponible { get; set; } = true;
    public string? Json { get; set; } = """{"respuesta":"Hola","productos":[]}""";
    public ModeloNoDisponibleException? Falla { get; set; }
    public string Sistema { get; private set; } = "";
    public IReadOnlyList<TurnoChat> Turnos { get; private set; } = [];

    public Task<RespuestaModelo> ResponderAsync(string sistema, IReadOnlyList<TurnoChat> turnos, CancellationToken ct)
    {
        if (Falla is not null) throw Falla;
        Sistema = sistema;
        Turnos = turnos;
        return Task.FromResult(new RespuestaModelo(Json));
    }
}

public class ChatApiFactory : ApiFactory
{
    public ModeloFalso Modelo { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.UseSetting("RateLimit:ChatPorMinuto", "1000");
        builder.ConfigureTestServices(s => s.AddSingleton<IModeloChat>(Modelo));
    }
}

public class ChatTests(ChatApiFactory factory) : IClassFixture<ChatApiFactory>
{
    private async Task<HttpResponseMessage> EnviarAsync(string? idioma = "es", List<int>? carrito = null, params (string rol, string texto)[] mensajes)
    {
        if (mensajes.Length == 0) mensajes = [("cliente", "Quiero algo dulce")];
        var req = new ChatRequest(await factory.CodigoMesaAsync(3), idioma,
            mensajes.Select(m => new ChatMensajeDto(m.rol, m.texto)).ToList(), carrito);
        return await factory.CrearCliente().PostAsJsonAsync("/api/chat", req, TestJson.Opciones);
    }

    private void Reiniciar()
    {
        factory.Modelo.Disponible = true;
        factory.Modelo.Falla = null;
        factory.Modelo.Json = """{"respuesta":"Hola","productos":[]}""";
    }

    [Fact]
    public async Task Estado_indica_si_hay_asistente()
    {
        Reiniciar();
        var r = await factory.CrearCliente().GetAsync("/api/chat");
        Assert.True((await r.LeerAsync<ChatEstadoDto>()).Disponible);

        factory.Modelo.Disponible = false;
        var r2 = await factory.CrearCliente().GetAsync("/api/chat");
        Assert.False((await r2.LeerAsync<ChatEstadoDto>()).Disponible);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await EnviarAsync()).StatusCode);
        Reiniciar();
    }

    [Fact]
    public async Task Devuelve_solo_productos_disponibles_de_la_carta()
    {
        Reiniciar();
        var cheesecake = await factory.ProductoIdAsync("Cheesecake de maracuyá");
        var brownie = await factory.ProductoIdAsync("Brownie");
        factory.Modelo.Json = $$"""
            {"respuesta":"Te recomiendo el cheesecake","productos":[
              {"id":{{cheesecake}},"cantidad":2},{"id":999999,"cantidad":1},{"id":{{cheesecake}},"cantidad":1},{"id":{{brownie}},"cantidad":80}]}
            """;

        var r = await EnviarAsync();

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        var dto = await r.LeerAsync<ChatRespuestaDto>();
        Assert.Equal("Te recomiendo el cheesecake", dto.Respuesta);
        Assert.Equal([cheesecake, brownie], dto.Productos.Select(p => p.Producto.Id));
        Assert.Equal(2, dto.Productos[0].Cantidad);
        Assert.Equal(20, dto.Productos[1].Cantidad);
        Assert.Equal(12.00m, dto.Productos[0].Producto.Precio);
    }

    [Fact]
    public async Task El_modelo_recibe_la_carta_el_carrito_y_la_conversacion_alternada()
    {
        Reiniciar();
        var capuccino = await factory.ProductoIdAsync("Capuccino");

        await EnviarAsync("en", [capuccino],
            ("angie", "¡Hola! Soy Angie"), ("cliente", "Something sweet"), ("cliente", "for two"), ("angie", "Brownie?"), ("cliente", "ok"));

        var m = factory.Modelo;
        Assert.Contains($"{capuccino} · Cappuccino · S/ 9.00", m.Sistema);
        Assert.Contains("English", m.Sistema);
        Assert.Contains("ya tiene en su pedido: Cappuccino", m.Sistema);
        Assert.Equal([true, false, true], m.Turnos.Select(t => t.EsCliente));
        Assert.Equal("Something sweet\nfor two", m.Turnos[0].Texto);
    }

    [Fact]
    public async Task No_recomienda_productos_agotados()
    {
        Reiniciar();
        var brownie = await factory.ProductoIdAsync("Brownie");
        using (var scope = factory.CrearScope())
        {
            var db = factory.Db(scope);
            var p = await db.Productos.FindAsync(brownie);
            p!.Disponible = false;
            await db.SaveChangesAsync();
        }
        factory.Modelo.Json = $$"""{"respuesta":"Brownie","productos":[{"id":{{brownie}},"cantidad":1}]}""";

        var dto = await (await EnviarAsync()).LeerAsync<ChatRespuestaDto>();

        Assert.Empty(dto.Productos);
        Assert.DoesNotContain("Brownie", factory.Modelo.Sistema);
        using (var scope = factory.CrearScope())
        {
            var db = factory.Db(scope);
            (await db.Productos.FindAsync(brownie))!.Disponible = true;
            await db.SaveChangesAsync();
        }
    }

    [Theory]
    [InlineData("angie")]
    [InlineData("sistema")]
    public async Task Rechaza_conversaciones_invalidas(string rolFinal)
    {
        Reiniciar();
        var r = await EnviarAsync("es", null, ("cliente", "hola"), (rolFinal, "x"));
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
        Assert.Equal("mensajes_invalidos", await r.CodigoErrorAsync());
    }

    [Fact]
    public async Task Rechaza_textos_muy_largos_y_mesa_invalida()
    {
        Reiniciar();
        Assert.Equal(HttpStatusCode.BadRequest, (await EnviarAsync("es", null, ("cliente", new string('a', 501)))).StatusCode);

        var r = await factory.CrearCliente().PostAsJsonAsync("/api/chat",
            new ChatRequest("noexiste", "es", [new ChatMensajeDto("cliente", "hola")], null), TestJson.Opciones);
        Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
    }

    [Fact]
    public async Task Si_el_modelo_se_niega_o_responde_mal_contesta_algo_amable()
    {
        Reiniciar();
        factory.Modelo.Json = null;
        var negado = await (await EnviarAsync()).LeerAsync<ChatRespuestaDto>();
        Assert.Contains("no puedo ayudarte", negado.Respuesta);

        factory.Modelo.Json = "esto no es json";
        var roto = await EnviarAsync();
        Assert.Equal(HttpStatusCode.OK, roto.StatusCode);
        Assert.Empty((await roto.LeerAsync<ChatRespuestaDto>()).Productos);
    }

    [Fact]
    public async Task Si_la_api_esta_saturada_devuelve_429()
    {
        Reiniciar();
        factory.Modelo.Falla = new ModeloNoDisponibleException("chat_ocupado");
        var r = await EnviarAsync();
        Assert.Equal(HttpStatusCode.TooManyRequests, r.StatusCode);
        Assert.Equal("chat_ocupado", await r.CodigoErrorAsync());
        Reiniciar();
    }
}
