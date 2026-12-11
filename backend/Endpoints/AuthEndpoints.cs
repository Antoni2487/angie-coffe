using AngieCoffe.Api.Contracts;
using AngieCoffe.Api.Services;

namespace AngieCoffe.Api.Endpoints;

public static class AuthEndpoints
{
    public const string PoliticaLogin = "login";

    public static RouteGroupBuilder MapAuthEndpoints(this RouteGroupBuilder api)
    {
        api.MapPost("/auth/login", (LoginRequest req, TokenService tokens) =>
            tokens.CredencialesValidas(req.Usuario, req.Password)
                ? Results.Ok(tokens.Emitir())
                : new ErrorApi(StatusCodes.Status401Unauthorized, "credenciales_invalidas", "Usuario o contraseña incorrectos.").ToResult())
            .RequireRateLimiting(PoliticaLogin);

        return api;
    }
}
