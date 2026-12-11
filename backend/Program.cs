using System.Text.Json.Serialization;
using AngieCoffe.Api.Data;
using AngieCoffe.Api.Endpoints;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseNpgsql(builder.Configuration.GetConnectionString("Default")));

builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

var app = builder.Build();

var api = app.MapGroup("/api");
api.MapMenuEndpoints();

// Migración + seed al iniciar (idempotentes).
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    if (app.Configuration.GetValue("Db:MigrarAlIniciar", true))
        await db.Database.MigrateAsync();
    await Seed.EjecutarAsync(db);
}

app.Run();

public partial class Program;
