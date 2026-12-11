using System.Security.Cryptography;
using Microsoft.AspNetCore.Identity;

namespace AngieCoffe.Api.Services;

public static class Seguridad
{
    private static readonly PasswordHasher<object> Hasher = new();
    private static readonly object Usuario = new();

    public static string HashPassword(string password) => Hasher.HashPassword(Usuario, password);

    public static bool VerificarPassword(string hash, string password)
    {
        if (string.IsNullOrEmpty(hash)) return false;
        try
        {
            return Hasher.VerifyHashedPassword(Usuario, hash, password) != PasswordVerificationResult.Failed;
        }
        catch (FormatException)
        {
            return false;
        }
    }

    /// <summary>Token aleatorio en minúsculas [a-z0-9] (sin caracteres ambiguos).</summary>
    public static string CodigoAleatorio(int longitud)
    {
        const string alfabeto = "abcdefghjkmnpqrstuvwxyz23456789";
        return RandomNumberGenerator.GetString(alfabeto, longitud);
    }

    public static string TokenHex(int bytes = 16) => Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(bytes));
}
