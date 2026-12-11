using System.Net.Http.Headers;
using System.Net.Http.Json;
using AngieCoffe.Api.Data;
using AngieCoffe.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Testcontainers.PostgreSql;

namespace AngieCoffe.Api.Tests;

/// <summary>
/// Levanta la API contra una base de datos PostgreSQL propia (una por instancia),
/// todas dentro de un único contenedor compartido por la corrida de pruebas.
/// </summary>
public class ApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    public const string StaffUsuario = "staff-test";
    public const string StaffPassword = "clave-de-prueba";
    /// <summary>Valor de override que significa "no tocar: usar appsettings.json".</summary>
    public const string UsarDefault = "<default>";

    private static readonly SemaphoreSlim Lock = new(1, 1);
    private static PostgreSqlContainer? _container;

    private readonly Dictionary<string, string?> _overrides;
    private string _connectionString = "";

    public ApiFactory() : this(new Dictionary<string, string?>()) { }

    /// <summary>Instancia aislada con configuración propia. Llamar a IniciarAsync() antes de usarla.</summary>
    internal ApiFactory(Dictionary<string, string?> overrides) => _overrides = overrides;

    public static async Task<ApiFactory> CrearAsync(Dictionary<string, string?> overrides)
    {
        var f = new ApiFactory(overrides);
        await f.InitAsync();
        return f;
    }

    private static async Task<PostgreSqlContainer> ContainerAsync()
    {
        await Lock.WaitAsync();
        try
        {
            if (_container is null)
            {
                var c = new PostgreSqlBuilder("postgres:16-alpine").Build();
                await c.StartAsync();
                _container = c;
            }
            return _container;
        }
        finally { Lock.Release(); }
    }

    async Task IAsyncLifetime.InitializeAsync() => await InitAsync();

    private async Task InitAsync()
    {
        var container = await ContainerAsync();
        var db = "t_" + Guid.NewGuid().ToString("N")[..12];
        _connectionString = container.GetConnectionString().Replace("Database=postgres", $"Database={db}");
        // Fuerza el arranque (migración + seed) ahora, no en la primera petición.
        _ = Server;
    }

    Task IAsyncLifetime.DisposeAsync() => Task.CompletedTask;

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        var settings = new Dictionary<string, string?>
        {
            ["ConnectionStrings:Default"] = _connectionString,
            ["Jwt:Key"] = "clave-jwt-solo-para-pruebas-0123456789abcdef",
            ["Jwt:Issuer"] = "angie-coffe-api",
            ["Jwt:ExpiraMinutos"] = "480",
            ["Staff:Usuario"] = StaffUsuario,
            ["Staff:PasswordHash"] = Seguridad.HashPassword(StaffPassword),
            ["RateLimit:PedidosPorMinuto"] = "1000",
            ["RateLimit:LoginPorMinuto"] = "1000",
            ["Cors:Origen"] = "http://localhost:4200",
        };
        foreach (var (k, v) in _overrides)
        {
            if (v == UsarDefault) settings.Remove(k); // deja el valor de appsettings.json
            else settings[k] = v;
        }
        foreach (var (k, v) in settings) builder.UseSetting(k, v);
    }

    public IServiceScope CrearScope() => Services.CreateScope();

    public AppDbContext Db(IServiceScope scope) => scope.ServiceProvider.GetRequiredService<AppDbContext>();

    public HttpClient CrearCliente() => CreateClient();
}
