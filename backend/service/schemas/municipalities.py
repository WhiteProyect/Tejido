"""Municipios del Bajo Cauca que usa TEJIDO (origen del talento contratable y municipio de cada
publicacion y artista).

Sus nombres para el frontend viven en frontend/src/utils/constants.js (MUNICIPALITIES, mismas
claves); hay que mantener las dos listas iguales.
"""
MUNICIPALITY_LABELS = {
    "caucasia": "Caucasia",
    "caceres": "Cáceres",
    "taraza": "Tarazá",
    "nechi": "Nechí",
    "elbagre": "El Bagre",
    "zaragoza": "Zaragoza",
}

MUNICIPALITIES = frozenset(MUNICIPALITY_LABELS)


def municipality_slug(value) -> str | None:
    """El slug si es uno de los 6 (sin importar mayusculas ni espacios); None si falta o no vale."""
    slug = str(value or "").strip().lower()
    return slug if slug in MUNICIPALITIES else None
