namespace AngieCoffe.Api.Domain;

/// <summary>Cómo piensa pagar el cliente al pedir la cuenta (el cobro se hace en el local).</summary>
public enum MetodoPago
{
    Yape,
    Plin,
    Efectivo,
    Transferencia
}
