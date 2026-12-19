from typing import Optional

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, field_validator
from sqlalchemy.orm import Session

from backend.service.api.caching import revalidated_json
from backend.service.api.deps import get_current_user_for_write, require_roles
from backend.service.db.session import get_db
from backend.service.errors import AppError
from backend.service.schemas.fields import our_cloudinary_image
from backend.service.schemas.municipalities import MUNICIPALITY_LABELS, municipality_slug
from backend.service.services import municipality_facts, municipality_images
from backend.service.services.municipalities import municipality_page

router = APIRouter()
MUNICIPALITY_FOLDER = "tejido/municipios"


def _slug_or_404(slug: str) -> str:
    valid = municipality_slug(slug)
    if valid is None or valid != slug:
        raise AppError(404, "NOT_FOUND", "Municipio no encontrado")
    return valid


# Va antes de /{slug}: si no, "images" se tomaria como un municipio.
@router.get("/api/municipalities/images")
def images(request: Request, db: Session = Depends(get_db)):
    """Publico: {slug: {card_url, cover_url}} de los 6 (None donde no hay imagen: el frontend usa un color solido)."""
    return revalidated_json(request, municipality_images.all_images(db))


@router.get("/api/municipalities/{slug}")
def municipality(slug: str, response: Response, db: Session = Depends(get_db)):
    """Publico: contenido publicado de un municipio (services/municipalities.py)."""
    valid = _slug_or_404(slug)
    response.headers["Cache-Control"] = "public, max-age=120"
    return municipality_page(db, valid)


@router.get("/api/municipalities/{slug}/facts")
def facts(slug: str, request: Request):
    """Publico: datos rapidos desde Wikidata y Open-Meteo (services/municipality_facts.py), solo los presentes."""
    return revalidated_json(request, municipality_facts.get_facts(_slug_or_404(slug)))


class MunicipalityImagesInput(BaseModel):
    card_url: Optional[str] = None
    cover_url: Optional[str] = None

    @field_validator("card_url", "cover_url", mode="before")
    @classmethod
    def _image(cls, v):
        # null (o vacio) borra el campo; si no, debe ser una imagen nuestra de Cloudinary en tejido/municipios.
        v = str(v or "").strip()
        return our_cloudinary_image(v, MUNICIPALITY_FOLDER) if v else None


@router.put("/api/admin/municipalities/{slug}/images")
def put_images(slug: str, payload: MunicipalityImagesInput, response: Response, user: Optional[dict] = Depends(get_current_user_for_write),
               db: Session = Depends(get_db, scope="function")):
    """Solo ADMIN. Cambia card_url y/o cover_url (los que vengan en el cuerpo; null borra). Devuelve los 6."""
    require_roles(user, ("ADMIN",), "Acceso administrativo requerido")
    if slug not in MUNICIPALITY_LABELS:
        raise AppError(404, "NOT_FOUND", "Municipio no encontrado")
    fields = {name: getattr(payload, name) for name in payload.model_fields_set}
    result = municipality_images.set_images(db, slug, fields)
    db.commit()
    response.headers["Cache-Control"] = "no-store"
    return result
