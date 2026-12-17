# TEJIDO

App - Caucasia (historia - cultura - turismo)

Plataforma web de descubrimiento territorial para Caucasia y el Bajo Cauca (Antioquia). Integra historias, eventos (agenda), oportunidades, lugares en un mapa vivo, talento contratable, artistas, los seis municipios y la historia de la región, incluyendo el sello musical Moneystack y sus artistas.

El estado detallado del proyecto, las decisiones y las reglas de trabajo están en [CLAUDE.md](CLAUDE.md); manténlo al día en cada cambio estructural.

Identidad visual y filosofía de diseño: [docs/MANUAL_ESENCIA_TEJIDO.md](docs/MANUAL_ESENCIA_TEJIDO.md).

---

## Stack

| Capa | Tecnología |
|------|------------|
| Backend | FastAPI, SQLAlchemy 2.0, Alembic, Pydantic v2 (pydantic-settings), Uvicorn |
| Base de datos | PostgreSQL (Neon), esquema versionado con Alembic |
| Frontend | React, Vite, Tailwind CSS v4, framer-motion; fuentes Clash Display y Cabinet Grotesk desde el CDN de Fontshare |
| Tests / CI | pytest (esquema temporal en una base de pruebas aparte: rama de Neon `TEST_DATABASE_URL`) + GitHub Actions |

## Estructura

```
tejido/
├── backend/
│   ├── alembic/             # Migraciones de esquema
│   ├── service/
│   │   ├── api/routes/      # Routers por dominio (auth, publications, artists, ...)
│   │   ├── core/            # Configuración, seguridad, logging
│   │   ├── db/              # Sesión SQLAlchemy
│   │   ├── models/          # Modelos ORM (tables.py)
│   │   ├── schemas/         # Validación Pydantic
│   │   ├── services/        # Lógica de negocio
│   │   ├── main.py          # App FastAPI
│   │   └── seed.py          # Datos iniciales idempotentes
│   └── tests_fastapi/       # Suite de tests
├── docs/                    # Manual de identidad, contexto general y handoff de TEJIDO
├── frontend/
│   ├── public/              # Estáticos (images/, videos/; las fotos de contenido viven en Cloudinary)
│   ├── scripts/             # header-stacking.mjs (prueba npm run test:header)
│   └── src/                 # App React (components, screens, styles, utils, services)
├── scripts/                 # Arranque local y scripts de mantenimiento (ver scripts/README.md)
├── AGENTS.md                # Reglas de trabajo del proyecto
├── CLAUDE.md                # Contexto y estado del proyecto para cada sesión
├── alembic.ini
├── requirements.txt
└── server.py                # Punto de entrada (uvicorn)
```

## Arranque local

Requiere `.env` en la raíz con `DATABASE_URL` (ver `.env.example`).

```powershell
./scripts/INICIAR_TEJIDO.ps1
```

Levanta backend (`http://127.0.0.1:8765`) y frontend (`http://127.0.0.1:5173`) y abre el navegador. Solo el backend, con recarga automática: `npm --prefix frontend run dev:backend` (nodemon; es la forma recomendada en desarrollo). Solo el frontend: `npm run dev` dentro de `frontend/`.

Verificación: `curl http://127.0.0.1:8765/api/health` → `{"status":"ok","database":"ok",...}`.

## Configuración (`.env`)

```bash
DATABASE_URL=postgresql+psycopg://usuario:password@host:5432/tejido?sslmode=require  # requerido
TEST_DATABASE_URL=postgresql+psycopg://...   # solo pytest: rama de Neon de pruebas (ver Tests)
HOST=127.0.0.1
PORT=8765
ENVIRONMENT=development   # "production" oculta /docs, /redoc y /openapi.json
LOG_LEVEL=INFO
MAX_BODY_BYTES=1000000
REQUEST_TIMEOUT_SECONDS=30

# Correo (Resend): invitaciones, verificación de correo, avisos al equipo y de cierre de oportunidades
RESEND_API_KEY=re_...
EMAIL_FROM=TEJIDO <tejido@tejido.com.co>
SUPPORT_EMAIL=...            # avisos al equipo (una o varias, separadas por coma); vacía = no se envían
FRONTEND_BASE_URL=http://localhost:5173   # base de los enlaces de los correos

# Imágenes (Cloudinary): sin estas tres el backend arranca, pero solo se pueden pegar enlaces
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
```

`.env` nunca se versiona (plantilla con comentarios en `.env.example`).

## Base de datos

```bash
py -m alembic upgrade head        # aplicar migraciones
py -m alembic revision --autogenerate -m "descripcion"   # nueva migración
```

Todo cambio de esquema pasa por Alembic, y el archivo de cada migración se sube al repo junto con aplicarla: si la base queda en una revisión sin archivo, `alembic` deja de funcionar ("Can't locate revision"). Las tablas `sponsors` y `analytics_events` existen en la base y tienen migración, pero aún no modelo en `models/tables.py`. El seed (`backend/service/seed.py`) es idempotente e incluye cuentas demo y los artistas Og Mauro y DJ Apolo.

## Tests

La suite **nunca** corre contra la base principal: usa `TEST_DATABASE_URL`, una rama de Neon dedicada a pruebas.

1. En la consola de Neon: *Branches → Create branch* (p. ej. `pruebas`, desde `main`). Copia su cadena de conexión (la del endpoint de esa rama, con `postgresql+psycopg://` y `?sslmode=require`).
2. Ponla en tu `.env` (o en el entorno) como `TEST_DATABASE_URL=...`. No la copies en archivos versionados.
3. Corre:

```bash
py -m pytest backend/tests_fastapi -v
```

`conftest.py` se niega a correr (código de salida 4) si falta `TEST_DATABASE_URL` o si apunta a la misma base que `DATABASE_URL` (mismo host, con o sin `-pooler`, y misma base de datos). Antes de importar la app cambia `settings.database_url` por la de pruebas: la app, el seed, los scripts y las pruebas de migración solo ven esa rama.

Cada corrida crea un schema `test_<12 hex>` con una tabla `_test_meta` (hora, proceso y equipo que lo creó) y lo borra al terminar. Si una corrida muere antes (proceso cortado, equipo suspendido), la siguiente borra al iniciar los `test_<12 hex>` con `_test_meta` de más de 6 horas que nadie esté usando; nunca toca otros schemas.

En GitHub Actions, `TEST_DATABASE_URL` apunta al Postgres del propio job (`.github/workflows/tests.yml`).

Prueba del frontend: `npm --prefix frontend run test:header` (Playwright; con Vite corriendo en 5173 y la API simulada) comprueba que nada tape el header en las pantallas principales a 1300, 768 y 390 px. Tarda unos 10-15 minutos; se puede correr por partes con `HEADER_ONLY=inicio,agenda` y `HEADER_WIDTHS=390`.

## Roles

| Rol | Permisos |
|-----|----------|
| ADMIN | Publica directo, modera todo, gestiona gestores, ramas, municipios, carrusel, talento y artistas |
| GESTOR | Publica en su rama (en borrador hasta que se aprueba) y tiene perfil público. Si es **líder de su rama** (no es un rol aparte) aprueba las solicitudes de ingreso y modera a sus participantes |
| CIUDADANO | Navega, guarda publicaciones y talento, reporta y puede pedir participar en una rama |

Las cuentas demo del seed (`admin@tejido.co`, `gestor@tejido.co`, `ciudadano@tejido.co`) solo existen en desarrollo y en las pruebas: se borraron de la base real y el seed no corre con `ENVIRONMENT=production`.

## Seguridad

- Contraseñas con PBKDF2-SHA256 (120.000 iteraciones); tokens Bearer de 8 horas persistidos en `sessions`.
- Rate limiting en login (5 intentos fallidos / 5 min por correo + IP → 429).
- Límite de tamaño de body y timeout por request; logging estructurado.
- Consultas parametrizadas vía SQLAlchemy.

## Estado

Backend en FastAPI + PostgreSQL (Neon), migraciones aplicadas hasta `c2e4f6a8b0d1` (diciembre de 2026). El despliegue (hosting, Docker, dominio) está pendiente y se hará una vez cerrado el desarrollo de funcionalidades. Al desplegar: cambiar el proveedor de teselas del mapa vivo, programar el aviso diario de cierre de oportunidades y tener en cuenta que las fuentes se sirven desde el CDN de Fontshare.
