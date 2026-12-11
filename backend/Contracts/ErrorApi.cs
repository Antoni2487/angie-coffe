namespace AngieCoffe.Api.Contracts;

/// <summary>Error de negocio: se serializa como { codigo, mensaje, productoId? }.</summary>
public record ErrorApi(int Status, string Codigo, string Mensaje, int? ProductoId = null)
{
    public IResult ToResult() => Results.Json(
        ProductoId is null
            ? new { codigo = Codigo, mensaje = Mensaje }
            : (object)new { codigo = Codigo, mensaje = Mensaje, productoId = ProductoId },
        statusCode: Status);

    public static ErrorApi NoEncontrado(string codigo, string mensaje) => new(StatusCodes.Status404NotFound, codigo, mensaje);
    public static ErrorApi Invalido(string codigo, string mensaje) => new(StatusCodes.Status400BadRequest, codigo, mensaje);
    public static ErrorApi Conflicto(string codigo, string mensaje) => new(StatusCodes.Status409Conflict, codigo, mensaje);
}

/// <summary>Resultado de una operación de servicio: valor o error.</summary>
public record Resultado<T>(T? Valor, ErrorApi? Error)
{
    public bool Ok => Error is null;
    public static Resultado<T> Exito(T valor) => new(valor, null);
    public static Resultado<T> Falla(ErrorApi error) => new(default, error);
    public static implicit operator Resultado<T>(ErrorApi error) => Falla(error);
}
