namespace AngieCoffe.Api.Services;

/// <summary>Conversión entre UTC (lo que se guarda) y la hora local del negocio.</summary>
public class Hora(IConfiguration config, TimeProvider reloj)
{
    private readonly TimeZoneInfo _zona = Zona(config["Negocio:ZonaHoraria"] ?? "America/Lima");

    private static TimeZoneInfo Zona(string id)
    {
        try { return TimeZoneInfo.FindSystemTimeZoneById(id); }
        catch (TimeZoneNotFoundException) { return TimeZoneInfo.CreateCustomTimeZone("Lima", TimeSpan.FromHours(-5), "Lima", "Lima"); }
    }

    public DateTime ALocal(DateTime utc) => TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), _zona);

    public DateOnly HoyLocal() => DateOnly.FromDateTime(ALocal(reloj.GetUtcNow().UtcDateTime));

    /// <summary>Rango [inicio, fin) en UTC para días locales; hasta es inclusivo. Por defecto: hoy.</summary>
    public (DateTime InicioUtc, DateTime FinUtc) RangoUtc(DateOnly? desde, DateOnly? hasta)
    {
        var d = desde ?? hasta ?? HoyLocal();
        var h = hasta ?? desde ?? HoyLocal();
        return (AUtc(d.ToDateTime(TimeOnly.MinValue)), AUtc(h.AddDays(1).ToDateTime(TimeOnly.MinValue)));
    }

    private DateTime AUtc(DateTime local) =>
        TimeZoneInfo.ConvertTimeToUtc(DateTime.SpecifyKind(local, DateTimeKind.Unspecified), _zona);
}
