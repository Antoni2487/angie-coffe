using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using AngieCoffe.Api.Contracts;
using Microsoft.IdentityModel.Tokens;

namespace AngieCoffe.Api.Services;

public class TokenService(IConfiguration config, TimeProvider reloj)
{
    public static SymmetricSecurityKey Clave(IConfiguration config)
    {
        var key = config["Jwt:Key"];
        if (string.IsNullOrEmpty(key) || Encoding.UTF8.GetByteCount(key) < 32)
            throw new InvalidOperationException("Jwt:Key debe tener al menos 32 caracteres.");
        return new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
    }

    /// <summary>Valida las credenciales del único usuario del personal.</summary>
    public bool CredencialesValidas(string? usuario, string? password)
    {
        var esperado = config["Staff:Usuario"];
        if (string.IsNullOrEmpty(esperado) || string.IsNullOrEmpty(usuario) || string.IsNullOrEmpty(password))
            return false;
        var usuarioOk = string.Equals(usuario.Trim(), esperado, StringComparison.OrdinalIgnoreCase);
        var passwordOk = Seguridad.VerificarPassword(config["Staff:PasswordHash"] ?? "", password);
        return usuarioOk && passwordOk;
    }

    public LoginResponse Emitir()
    {
        var expira = reloj.GetUtcNow().UtcDateTime.AddMinutes(config.GetValue("Jwt:ExpiraMinutos", 480));
        var issuer = config["Jwt:Issuer"];
        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: issuer,
            claims: [new Claim(ClaimTypes.Name, config["Staff:Usuario"]!), new Claim(ClaimTypes.Role, "staff")],
            expires: expira,
            signingCredentials: new SigningCredentials(Clave(config), SecurityAlgorithms.HmacSha256));
        return new LoginResponse(new JwtSecurityTokenHandler().WriteToken(token), expira);
    }
}
