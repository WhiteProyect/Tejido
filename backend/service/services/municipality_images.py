"""Imagenes de cada municipio (tabla municipality_images): card_url (tarjeta del hub #municipios) y cover_url
(portada de #municipio/<slug>). Las sube el admin a Cloudinary (scope "municipality", tejido/municipios)."""
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from backend.service.models.tables import MunicipalityImage
from backend.service.schemas.municipalities import MUNICIPALITY_LABELS
from backend.service.services.auth import now_utc

FIELDS = ("card_url", "cover_url")


def all_images(db: Session) -> dict:
    """{slug: {card_url, cover_url}} de los 6 municipios (None donde no hay imagen)."""
    rows = {row.slug: row for row in db.execute(select(MunicipalityImage)).scalars()}
    return {slug: {field: getattr(rows.get(slug), field, None) for field in FIELDS} for slug in MUNICIPALITY_LABELS}


def set_images(db: Session, slug: str, fields: dict) -> dict:
    """Cambia solo los campos enviados (None borra ese campo)."""
    values = {field: fields[field] for field in FIELDS if field in fields}
    if values:
        stamp = {**values, "updated_at": now_utc()}
        db.execute(pg_insert(MunicipalityImage).values(slug=slug, **stamp).on_conflict_do_update(index_elements=["slug"], set_=stamp))
        db.flush()
    return all_images(db)
