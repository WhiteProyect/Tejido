# Scripts - TEJIDO

Arranque local y mantenimiento. Todos los scripts que escriben en la base son **dry-run por defecto** y leen la
conexión de `.env` (nunca la imprimen). Ninguno se corre contra la base principal sin autorización.

## Arranque

### `INICIAR_TEJIDO.ps1` (recomendado)
Windows (PowerShell): levanta el backend (8765) y el frontend con Vite (5173) y abre el navegador.
```powershell
./scripts/INICIAR_TEJIDO.ps1
```

### `INICIAR_TEJIDO.bat`
Windows (cmd): invoca el `.ps1`.

En desarrollo el backend va con recarga automática: `npm --prefix frontend run dev:backend` (nodemon).

Verificación: `curl http://127.0.0.1:8765/api/health` → `{"status": "ok", "database": "ok", ...}`.

## Mantenimiento

| Script | Qué hace |
|---|---|
| `links_invitacion_admins.py` | Genera los enlaces de invitación de los admins |
| `marcar_lider.py` | Nombra líder de una rama (`--aplicar` para escribir) |
| `eliminar_cuentas_demo.py` | Borra las cuentas demo del seed con sus publicaciones (`--aplicar`; ya aplicado en la base real) |
| `migrar_imagenes_a_cloudinary.py` | Sube a Cloudinary las fotos de artistas y las portadas de categoría (ya aplicado) |
| `migrar_imagenes_municipios.py` | Sube a Cloudinary las imágenes de los municipios y las registra (`--apply --yes`; ya aplicado) |
| `verificar_datos_municipios.py` | Muestra los datos rápidos de los municipios (Wikidata y Open-Meteo), solo lectura |
| `preview_correos.py <carpeta>` | Genera la vista previa de los correos sin enviarlos |

El aviso diario de cierre de oportunidades es un módulo: `py -m backend.service.scripts.send_opportunity_reminders`
(dry-run; `--send` envía).

## Configuración

Las variables se leen de `.env` (plantilla en `.env.example`) vía `pydantic-settings`
(`backend/service/core/config.py`).

---

**Última actualización:** 2026-12-16
