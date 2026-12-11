using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using AngieCoffe.Api.Data;
using AngieCoffe.Api.Endpoints;
using AngieCoffe.Api.Services;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;

builder.Services.AddDbContext<AppDbContext>(o => o.UseNpgsql(config.GetConnectionString("Default")));
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddScoped<PedidoService>();

builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

// Detrás del proxy de Render: tomar la IP real del último salto de X-Forwarded-For.
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.ForwardLimit = 1;
    o.KnownIPNetworks.Clear();
    o.KnownProxies.Clear();
});

builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy(PedidoEndpoints.PoliticaPedidos, ctx => PorIp(ctx, config.GetValue("RateLimit:PedidosPorMinuto", 5)));
});

var app = builder.Build();

app.UseForwardedHeaders();
app.UseRateLimiter();

var api = app.MapGroup("/api");
api.MapMenuEndpoints();
api.MapPedidoEndpoints();

// Migración + seed al iniciar (idempotentes).
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    if (app.Configuration.GetValue("Db:MigrarAlIniciar", true))
        await db.Database.MigrateAsync();
    await Seed.EjecutarAsync(db);
}

app.Run();

static RateLimitPartition<string> PorIp(HttpContext ctx, int porMinuto) =>
    RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "desconocida",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = porMinuto, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 });

public partial class Program;
