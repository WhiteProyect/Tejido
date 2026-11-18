"""Datos rapidos de cada municipio (GET /api/municipalities/{slug}/facts), leidos de APIs abiertas. No se
guardan en la base ni en el codigo: viven en una cache en memoria del proceso.

- Wikidata (wbgetentities del QID): poblacion P1082 (la de rango preferido o, si no hay, la de fecha P585
  mas reciente; con su ano), fundacion P571 (fecha con su precision), altitud P2044 (metros) y
  coordenadas P625.
- Open-Meteo: elevacion para las coordenadas cuando Wikidata no trae altitud, y el clima: promedio de la
  temperatura media diaria del ultimo ano completo (archivo historico), redondeado en grados.

Cache por municipio y fuente con vencimiento (Wikidata 7 dias, Open-Meteo 30). Si una actualizacion falla
se sigue sirviendo el ultimo valor bueno (y no se reintenta hasta RETRY_AFTER); si nunca hubo uno, el dato
se omite. Nunca hay valores inventados ni de relleno. Consultas con TIMEOUT corto y una sola a la vez por
municipio (lock). Las coordenadas para Open-Meteo son las de Wikidata: sin ellas, no hay clima.
"""
import threading
import time
from datetime import date

import httpx

from backend.service.core.config import settings

# QID de cada municipio, verificados: pais Colombia (P17 = Q739), "municipio de Colombia" (P31) en Antioquia
# / Bajo Cauca (P131). Ojo con los homonimos: Caceres y Zaragoza de Espana, Caceres de Brasil, etc.
WIKIDATA_QIDS = {
    "caucasia": "Q511705",
    "caceres": "Q2431763",
    "taraza": "Q2075499",
    "nechi": "Q1441743",
    "elbagre": "Q1014722",
    "zaragoza": "Q1441664",
}
LOCATION_TEXT = "Bajo Cauca, Antioquia"
WIKIDATA_URL = "https://www.wikidata.org/w/api.php"
ELEVATION_URL = "https://api.open-meteo.com/v1/elevation"
ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
TIMEOUT = 3.0
DAY = 24 * 3600
TTL = {"wikidata": 7 * DAY, "climate": 30 * DAY, "elevation": 30 * DAY}
RETRY_AFTER = 10 * 60
METRE = "http://www.wikidata.org/entity/Q11573"
GREGORIAN = "http://www.wikidata.org/entity/Q1985727"
PRECISION = {9: "year", 10: "month", 11: "day"}

_cache: dict = {}  # (slug, fuente) -> {"value", "expires", "retry"}
_locks = {slug: threading.Lock() for slug in WIKIDATA_QIDS}


def clear_cache() -> None:
    _cache.clear()


def _get_json(url: str, params: dict) -> dict:
    response = httpx.get(url, params=params, headers={"User-Agent": settings.external_user_agent}, timeout=TIMEOUT)
    response.raise_for_status()
    return response.json()


# ─────────────────────────── lectura de Wikidata ───────────────────────────

def _value(claim):
    return claim.get("mainsnak", {}).get("datavalue", {}).get("value")


def _point_in_time(claim):
    for qualifier in claim.get("qualifiers", {}).get("P585", []):
        value = qualifier.get("datavalue", {}).get("value") or {}
        if value.get("time"):
            return value["time"]
    return None


def _year(time_text) -> int | None:
    try:
        return int(str(time_text).lstrip("+")[:4]) if time_text else None
    except ValueError:
        return None


def pick_population(claims: list) -> dict | None:
    """La de rango preferido; si no hay, la de P585 mas reciente (sin fecha cuenta como la mas vieja)."""
    usable = [c for c in claims if c.get("rank") != "deprecated" and isinstance(_value(c), dict) and _value(c).get("amount")]
    if not usable:
        return None
    preferred = [c for c in usable if c.get("rank") == "preferred"]
    pool = preferred or usable
    chosen = max(pool, key=lambda c: _point_in_time(c) or "")
    amount = int(float(_value(chosen)["amount"]))
    if amount <= 0:
        return None
    return {"value": amount, "year": _year(_point_in_time(chosen))}


def parse_founded(claims: list) -> dict | None:
    usable = [c for c in claims if c.get("rank") != "deprecated" and isinstance(_value(c), dict) and _value(c).get("time")]
    if not usable:
        return None
    chosen = next((c for c in usable if c.get("rank") == "preferred"), usable[0])
    value = _value(chosen)
    precision = PRECISION.get(value.get("precision"))
    text = value["time"].lstrip("+")[:10]
    year = _year(text)
    if precision is None or year is None:
        return None
    # Fechas del calendario juliano (anteriores a 1582): solo el ano, para no mostrar un dia corrido.
    if precision != "year" and value.get("calendarmodel") != GREGORIAN:
        precision = "year"
    if precision == "year":
        return {"value": str(year), "precision": "year"}
    return {"value": text[:7] if precision == "month" else text, "precision": precision}


def parse_altitude(claims: list) -> int | None:
    for claim in claims:
        value = _value(claim)
        if claim.get("rank") != "deprecated" and isinstance(value, dict) and value.get("unit") == METRE and value.get("amount"):
            return round(float(value["amount"]))
    return None


def parse_coordinates(claims: list) -> dict | None:
    for claim in claims:
        value = _value(claim)
        if claim.get("rank") != "deprecated" and isinstance(value, dict) and value.get("latitude") is not None:
            return {"lat": round(value["latitude"], 5), "lng": round(value["longitude"], 5)}
    return None


def fetch_wikidata(slug: str) -> dict:
    qid = WIKIDATA_QIDS[slug]
    data = _get_json(WIKIDATA_URL, {"action": "wbgetentities", "ids": qid, "props": "claims", "format": "json"})
    claims = data["entities"][qid]["claims"]
    return {
        "population": pick_population(claims.get("P1082", [])),
        "founded": parse_founded(claims.get("P571", [])),
        "altitude": parse_altitude(claims.get("P2044", [])),
        "coordinates": parse_coordinates(claims.get("P625", [])),
    }


# ─────────────────────────── Open-Meteo ───────────────────────────

def last_full_year(today: date | None = None) -> int:
    return (today or date.today()).year - 1


def fetch_elevation(coords: dict) -> int | None:
    data = _get_json(ELEVATION_URL, {"latitude": coords["lat"], "longitude": coords["lng"]})
    values = data.get("elevation") or []
    return round(float(values[0])) if values and values[0] is not None else None


def fetch_climate(coords: dict, year: int) -> dict | None:
    data = _get_json(ARCHIVE_URL, {"latitude": coords["lat"], "longitude": coords["lng"], "start_date": f"{year}-01-01",
                                   "end_date": f"{year}-12-31", "daily": "temperature_2m_mean", "timezone": "America/Bogota"})
    temps = [t for t in (data.get("daily") or {}).get("temperature_2m_mean") or [] if t is not None]
    if len(temps) < 300:  # un ano incompleto no es "el promedio del ultimo ano completo"
        return None
    return {"value": round(sum(temps) / len(temps)), "year": year}


# ─────────────────────────── cache ───────────────────────────

def _cached(slug: str, source: str, fetch, now: float):
    """Valor de la cache si sigue vigente; si no, intenta actualizar. Una falla deja el ultimo valor bueno."""
    key = (slug, source)
    entry = _cache.get(key)
    if entry and (now < entry["expires"] or now < entry.get("retry", 0)):
        return entry["value"]
    try:
        value = fetch()
    except Exception:  # red, tiempo de espera, HTTP o formato: se sirve lo ultimo bueno
        if entry:
            entry["retry"] = now + RETRY_AFTER
            return entry["value"]
        _cache[key] = {"value": None, "expires": 0, "retry": now + RETRY_AFTER, "failed": True}
        return None
    _cache[key] = {"value": value, "expires": now + TTL[source]}
    return value


def get_facts(slug: str, now: float | None = None, today: date | None = None) -> dict:
    """{location?, altitude?, climate?, population?, founded?}: solo lo que haya, cada uno con su fuente."""
    now = time.time() if now is None else now
    with _locks[slug]:
        wiki = _cached(slug, "wikidata", lambda: fetch_wikidata(slug), now) or {}
        coords = wiki.get("coordinates")
        altitude = wiki.get("altitude")
        altitude_source = "Wikidata" if altitude is not None else None
        climate = None
        if coords:
            if altitude is None:
                altitude = _cached(slug, "elevation", lambda: fetch_elevation(coords), now)
                altitude_source = "Open-Meteo" if altitude is not None else None
            year = last_full_year(today)
            climate = _cached(slug, "climate", lambda: fetch_climate(coords, year), now)
    facts = {}
    if coords:
        facts["location"] = {"value": LOCATION_TEXT, **coords, "source": "Wikidata"}
    if altitude is not None:
        facts["altitude"] = {"value": altitude, "unit": "m", "source": altitude_source}
    if climate:
        facts["climate"] = {**climate, "unit": "°C", "source": "Open-Meteo"}
    if wiki.get("population"):
        facts["population"] = {**{k: v for k, v in wiki["population"].items() if v is not None}, "source": "Wikidata"}
    if wiki.get("founded"):
        facts["founded"] = {**wiki["founded"], "source": "Wikidata"}
    return facts
