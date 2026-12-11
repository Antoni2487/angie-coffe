using System.Net;
using System.Text;
using AngieCoffe.Api.Domain;
using AngieCoffe.Api.Services;

namespace AngieCoffe.Api.Tests;

public class CsvTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private async Task<(HttpResponseMessage r, byte[] bytes, string[] lineas)> DescargarAsync(string desde, string hasta)
    {
        var staff = await factory.CrearClienteStaffAsync();
        var r = await staff.GetAsync($"/api/staff/export/pedidos.csv?desde={desde}&hasta={hasta}");
        var bytes = await r.Content.ReadAsByteArrayAsync();
        var texto = Encoding.UTF8.GetString(bytes).TrimStart('﻿');
        return (r, bytes, texto.Split("\r\n", StringSplitOptions.RemoveEmptyEntries));
    }

    [Fact]
    public async Task Csv_columnas()
    {
        var id = await factory.InsertarPedidoAsync(new DateTime(2026, 4, 1, 14, 5, 0, DateTimeKind.Utc), EstadoPedido.Entregado,
            [("Capuccino", 2), ("Brownie", 1)], puntaje: 5, comentario: "Muy rico, \"recomendado\"", nota: "sin azúcar", mesa: 3);

        var (r, bytes, lineas) = await DescargarAsync("2026-04-01", "2026-04-01");

        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Equal("text/csv", r.Content.Headers.ContentType?.MediaType);
        Assert.Equal("pedidos-2026-04-01-2026-04-01.csv", r.Content.Headers.ContentDisposition?.FileName?.Trim('"'));
        Assert.Equal([0xEF, 0xBB, 0xBF], bytes[..3]);
        Assert.Equal("Id,Fecha,Mesa,Estado,Total,Items,Nota,Idioma,Puntaje,Comentario", lineas[0]);
        Assert.Equal(2, lineas.Length);
        Assert.Equal($"{id},2026-04-01 09:05,3,Entregado,25.50,2x Capuccino; 1x Brownie,sin azúcar,es,5,\"Muy rico, \"\"recomendado\"\"\"", lineas[1]);
    }

    [Fact]
    public async Task Csv_inyeccion()
    {
        await factory.InsertarPedidoAsync(new DateTime(2026, 4, 2, 15, 0, 0, DateTimeKind.Utc), EstadoPedido.Entregado,
            [("Espresso", 1)], puntaje: 1, comentario: "=HYPERLINK(\"x\")", nota: "+51 999");

        var (_, _, lineas) = await DescargarAsync("2026-04-02", "2026-04-02");

        Assert.EndsWith(",\"'=HYPERLINK(\"\"x\"\")\"", lineas[1]);
        Assert.Contains(",'+51 999,", lineas[1]);
    }

    [Theory]
    [InlineData("simple", "simple")]
    [InlineData("a,b", "\"a,b\"")]
    [InlineData("línea\nnueva", "\"línea\nnueva\"")]
    [InlineData("-1", "'-1")]
    [InlineData("@x", "'@x")]
    [InlineData("", "")]
    public void Celda_escapa_segun_RFC4180(string valor, string esperado) =>
        Assert.Equal(esperado, CsvExporter.Celda(valor));
}
