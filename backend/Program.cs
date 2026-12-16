using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using AngieCoffe.Api.Data;
using AngieCoffe.Api.Endpoints;
using AngieCoffe.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

// Utilidad: `dotnet run -- hash-password <clave>` imprime el hash para Staff__PasswordHash.
if (args is ["hash-password", var clave, ..])
{
    Console.WriteLine(Seguridad.HashPassword(clave));
    return;
}

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;

builder.Services.AddDbContext<AppDbContext>(o => o.UseNpgsql(config.GetConnectionString("Default")));
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddScoped<PedidoService>();
builder.Services.AddSingleton<TokenService>();
builder.Services.AddSingleton<Hora>();
builder.Services.AddScoped<MetricasService>();
builder.Services.AddScoped<CsvExporter>();
builder.Services.AddScoped<RecomendacionService>();
builder.Services.AddSingleton<IModeloChat, ClaudeModeloChat>();
builder.Services.AddScoped<ChatService>();
builder.Services.AddScoped<IdeasService>();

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
    o.AddPolicy(PedidoEndpoints.PoliticaPedidos, ctx => PorIp(ctx, config.GetValue("RateLimit:PedidosPorMinuto", 30)));
    o.AddPolicy(AuthEndpoints.PoliticaLogin, ctx => PorIp(ctx, config.GetValue("RateLimit:LoginPorMinuto", 10)));
    o.AddPolicy(MenuEndpoints.PoliticaChat, ctx => PorIp(ctx, config.GetValue("RateLimit:ChatPorMinuto", 12)));
});

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o => o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidIssuer = config["Jwt:Issuer"],
        ValidateAudience = true,
        ValidAudience = config["Jwt:Issuer"],
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = TokenService.Clave(config),
        ValidateLifetime = true,
        ClockSkew = TimeSpan.FromMinutes(1),
    });
builder.Services.AddAuthorization();

builder.Services.AddCors(o => o.AddDefaultPolicy(p =>
{
    if (builder.Environment.IsDevelopment())
        p.AllowAnyOrigin();
    else
        p.WithOrigins((config["Cors:Origen"] ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
    p.AllowAnyHeader().AllowAnyMethod().WithExposedHeaders("Content-Disposition");
}));

var app = builder.Build();

app.UseForwardedHeaders();
app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

var api = app.MapGroup("/api");
api.MapMenuEndpoints();
api.MapPedidoEndpoints();
api.MapAuthEndpoints();
api.MapGroup("/staff").RequireAuthorization().MapStaffEndpoints().MapCartaEndpoints();
app.MapGet("/", () => Results.Ok(new { servicio = "Angie Coffe API", estado = "ok" }));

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
