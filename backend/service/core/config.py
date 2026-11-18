from pathlib import Path
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    # Ruta absoluta (no ".env" relativo): asi carga bien sin importar desde
    # que directorio se arranque el proceso -- scripts/INICIAR_TEJIDO.ps1
    # lanza el backend con cwd en backend/, no en la raiz del proyecto, y un
    # ".env" relativo ahi nunca lo encontraba (pydantic_settings fallaba con
    # "database_url: Field required" y nodemon quedaba en crash-loop).
    model_config = SettingsConfigDict(env_file=ROOT / ".env", env_file_encoding="utf-8", extra="ignore")

    # Sin default: si falta en .env/entorno, pydantic-settings falla al
    # arrancar con un error claro en vez de conectar en silencio a algo
    # inesperado. Fase 2: siempre PostgreSQL (ver backend/service/models,
    # que ya usa tipos especificos de Postgres como JSONB).
    database_url: str
    # Base SOLO para la suite de pytest (una rama de Neon dedicada a pruebas). La lee
    # backend/tests_fastapi/conftest.py, que no corre sin ella ni si apunta a la de database_url.
    test_database_url: str = ""

    # Vite (frontend/vite.config.js) proxea /api a este host:puerto; /images y /assets
    # los sirve Vite desde frontend/public/ en desarrollo.
    host: str = "127.0.0.1"
    port: int = 8765

    public_dir: Path = ROOT / "frontend" / "dist"

    # "production" endurece un par de cosas (ver main.py): oculta
    # /docs, /redoc y /openapi.json, y baja el detalle de los logs.
    environment: Literal["development", "production"] = "development"
    log_level: str = "INFO"

    # Limite de tamano de body por request.
    max_body_bytes: int = 1_000_000
    # Tiempo maximo por request antes de responder 504 (protege contra un
    # query colgado o un problema de red con Neon bloqueando un worker).
    request_timeout_seconds: float = 30.0

    # Correo (Resend) para las invitaciones de cuentas. Con defaults para que el
    # backend arranque sin ellos: si falta la API key, el envio falla, se loguea y el
    # endpoint devuelve igual el invite_link para compartirlo a mano.
    resend_api_key: str = ""
    email_from: str = "TEJIDO <notificaciones@tejido.com.co>"
    # Avisos al equipo (sugerencias, reportes, publicaciones en revision): una o varias
    # direcciones separadas por coma. Vacia = los avisos se omiten con un log de advertencia.
    support_email: str = ""
    # Base del link de invitacion: {frontend_base_url}/#invitacion/{token}
    frontend_base_url: str = "http://localhost:5173"

    # Subida de imagenes (Cloudinary): el backend firma y el navegador sube directo. Con defaults
    # vacios para que el backend arranque sin ellas; sin claves, POST /api/uploads/sign responde 503.
    cloudinary_cloud_name: str = ""
    cloudinary_api_key: str = ""
    cloudinary_api_secret: str = ""
    # User-Agent de las consultas a Wikidata y Open-Meteo (datos rapidos de los municipios). Wikimedia exige
    # un contacto: va la direccion publica del sitio, nunca un correo ni datos personales.
    external_user_agent: str = "TEJIDO-portal/1.0 (https://tejido.com.co)"

    @property
    def support_recipients(self) -> list[str]:
        return [address.strip() for address in self.support_email.split(",") if address.strip()]


settings = Settings()
