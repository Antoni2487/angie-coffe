# Despliegue

| Componente | Servicio | Plan |
|---|---|---|
| Frontend | Vercel | Gratis |
| API | Render (Web Service, Docker) | Gratis |
| Base de datos | Neon (PostgreSQL) | Gratis |

## Variables de entorno

### Backend (Render)

| Variable | Ejemplo | Descripción |
|---|---|---|
| `ConnectionStrings__Default` | `Host=...neon.tech;Database=angie;Username=...;Password=...;SSL Mode=Require` | Cadena de Neon |
| `Jwt__Key` | (cadena aleatoria ≥ 32 caracteres) | Firma de tokens |
| `Jwt__Issuer` | `angie-coffe-api` | |
| `Jwt__ExpiraMinutos` | `480` | Duración de la sesión del personal |
| `Staff__Usuario` | `angie` | Usuario del panel |
| `Staff__PasswordHash` | (hash generado con `dotnet run -- hash-password "<clave>"`) | Nunca la contraseña en texto plano |
| `Cors__Origen` | `https://angie-coffe.vercel.app` | Dominio del front (varios: separados por coma) |
| `ASPNETCORE_ENVIRONMENT` | `Production` | |

### Frontend (Vercel)

`src/environments/environment.prod.ts`
```ts
export const environment = {
  production: true,
  apiUrl: 'https://angie-coffe-api.onrender.com/api',
  publicUrl: 'https://angie-coffe.vercel.app'
};
```
`publicUrl` se usa para armar los links de los QR (`{publicUrl}/m/{codigo}`).

## Pasos

1. **Neon:** crear proyecto y copiar la cadena de conexión.
2. **Migraciones:** la API aplica las migraciones pendientes y el seed al iniciar (`Db__MigrarAlIniciar=true` por defecto). Para hacerlo a mano desde local:
   ```bash
   cd backend
   dotnet tool restore
   dotnet ef database update --connection "<cadena-neon>"
   ```
   El seed solo inserta datos si las tablas están vacías.
3. **Render:** New Web Service → repo → Root Directory `backend` → Runtime Docker → cargar variables.
4. **Vercel:** importar repo → Root Directory `frontend` → Framework Angular → Output `dist/frontend/browser`.
   El repo ya incluye `frontend/vercel.json` para que las rutas de la SPA no den 404. Antes de desplegar, revisa `apiUrl` y `publicUrl` en `frontend/src/environments/environment.prod.ts`.
5. **QR:** entrar a `/staff/qr` en producción e imprimir. Si cambia el dominio, se regeneran.

**Health check en Render:** usa la ruta `/` (responde `{"servicio":"Angie Coffe API","estado":"ok"}`).

## Ojo: arranque en frío de Render

El plan gratis "duerme" la API tras ~15 min sin uso y tarda un buen rato en despertar. **Antes de una demo o del pitch, abre la carta 2–3 minutos antes** para despertarla. Para uso real en la cafetería, pasar a un plan pagado o a un VPS.

## Dockerfile (backend)

```dockerfile
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY . .
RUN dotnet publish AngieCoffe.Api.csproj -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "AngieCoffe.Api.dll"]
```
