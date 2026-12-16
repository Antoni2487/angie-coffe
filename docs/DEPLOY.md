# Despliegue

| Componente | Servicio | Plan |
|---|---|---|
| Frontend | Vercel | Gratis |
| API | Render (Web Service, Docker) | Gratis |
| Base de datos | Supabase (PostgreSQL) | Gratis |

## Variables de entorno

### Backend (Render)

| Variable | Ejemplo | Descripción |
|---|---|---|
| `ConnectionStrings__Default` | `Host=aws-0-<region>.pooler.supabase.com;Port=5432;Database=postgres;Username=postgres.<ref>;Password=<clave>;SSL Mode=Require` | Cadena del **Session pooler** de Supabase (ver paso 1) |
| `Jwt__Key` | (cadena aleatoria ≥ 32 caracteres) | Firma de tokens |
| `Jwt__Issuer` | `angie-coffe-api` | |
| `Jwt__ExpiraMinutos` | `480` | Duración de la sesión del personal |
| `Staff__Usuario` | `angie` | Usuario del panel |
| `Staff__PasswordHash` | (hash generado con `dotnet run -- hash-password "<clave>"`) | Nunca la contraseña en texto plano |
| `Cors__Origen` | `https://angie-coffe.vercel.app` | Dominio del front (varios: separados por coma) |
| `ASPNETCORE_ENVIRONMENT` | `Production` | |
| `Chat__ApiKey` | (clave de la API de Claude, `sk-ant-...`) | Activa el chat "Pregúntale a Angie". Sin ella la carta funciona igual y el botón no aparece |
| `Chat__Modelo` | `claude-haiku-5-5` | Opcional. Modelo de Claude que usa Angie |
| `RateLimit__ChatPorMinuto` | `12` | Opcional. Mensajes por minuto por IP al chat |

### Frontend (Vercel)

`src/environments/environment.prod.ts`
```ts
export const environment = {
  production: true,
  apiUrl: 'https://angie-coffe.onrender.com/api',
  publicUrl: ''
};
```
`publicUrl` arma los links de los QR (`{publicUrl}/m/{codigo}`). Vacío usa el dominio desde el que se abre el panel; ponlo solo si usas un dominio propio.

## Pasos

1. **Supabase:** crear proyecto (región cercana, p. ej. São Paulo) y guardar la contraseña de la base.
   En **Connect → Connection string** elige **Session pooler** (puerto 5432) y conviértela al formato de Npgsql de la tabla.
   - No uses la conexión directa (`db.<ref>.supabase.co`): es solo IPv6 y Render no la alcanza.
   - No uses el Transaction pooler (puerto 6543): rompe las sentencias preparadas de Npgsql.
   - La API crea sus tablas en el esquema `public`; no hace falta crearlas desde el panel de Supabase.
2. **Migraciones:** la API aplica las migraciones pendientes y el seed al iniciar (`Db__MigrarAlIniciar=true` por defecto). Para hacerlo a mano desde local:
   ```bash
   cd backend
   dotnet tool restore
   dotnet ef database update --connection "<cadena-supabase>"
   ```
   El seed solo inserta datos si las tablas están vacías.
3. **Render:** New Web Service → repo → Root Directory `backend` → Runtime Docker → cargar variables.
4. **Vercel:** importar repo → Root Directory `frontend` → Framework Angular → Output `dist/frontend/browser`.
   El repo ya incluye `frontend/vercel.json` para que las rutas de la SPA no den 404. Antes de desplegar, revisa `apiUrl` y `publicUrl` en `frontend/src/environments/environment.prod.ts`.
5. **QR:** entrar a `/staff/qr` en producción e imprimir. Si cambia el dominio, se regeneran.

**Health check en Render:** usa la ruta `/` (responde `{"servicio":"Angie Coffe API","estado":"ok"}`).

## Chat con IA ("Pregúntale a Angie")

1. Crea una cuenta en [console.anthropic.com](https://console.anthropic.com), carga saldo y genera una API key en **API Keys**.
2. En Render → servicio → **Environment**, agrega `Chat__ApiKey` con esa clave y guarda (Render redespliega solo).
3. Abre la carta: debe aparecer el botón **Pregúntale a Angie**. `GET /api/chat` responde `{"disponible":true}`.

La clave queda solo en el servidor: el navegador nunca la ve. El modelo solo puede sugerir productos disponibles de la carta (el servidor descarta cualquier otro) y no crea pedidos: el cliente decide con el botón **Agregar**. Conviene poner un límite de gasto mensual en la consola de Anthropic.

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
