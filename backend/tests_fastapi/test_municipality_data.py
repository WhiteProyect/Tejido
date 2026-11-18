"""Imagenes de los municipios (municipality_images, /api/municipalities/images y el PUT del admin) y datos
rapidos (/api/municipalities/{slug}/facts, services/municipality_facts.py).

Sin red: las respuestas de Wikidata y Open-Meteo se simulan reemplazando municipality_facts._get_json. La cache
en memoria se vacia en cada prueba. Schema aislado del conftest; las imagenes vuelven a quedar vacias.
"""
from datetime import date

import pytest
from sqlalchemy import delete

from backend.service.core.config import settings
from backend.service.models.tables import MunicipalityImage
from backend.service.services import municipality_facts as mf
from backend.tests_fastapi.test_gestores_invites import schema_session
from backend.tests_fastapi.test_parity import auth_header, tokens  # noqa: F401
from backend.tests_fastapi.test_uploads import configured  # noqa: F401

TODAY = date(2026, 11, 15)


def url(name="foto", folder="tejido/municipios"):
    return f"https://res.cloudinary.com/tejido-test/image/upload/v1/{folder}/{name}.jpg"


@pytest.fixture(autouse=True)
def clean(monkeypatch):
    monkeypatch.setattr(settings, "cloudinary_cloud_name", "tejido-test")
    mf.clear_cache()
    yield
    mf.clear_cache()
    with schema_session() as db:
        db.execute(delete(MunicipalityImage))


@pytest.fixture
def admin(tokens):
    return auth_header(tokens, "admin")


# ─────────────────────────── imagenes ───────────────────────────

def test_public_images_and_etag(client, admin):
    resp = client.get("/api/municipalities/images")
    assert resp.status_code == 200 and resp.headers["cache-control"] == "public, no-cache"
    data = resp.json()
    assert list(data) == ["caucasia", "caceres", "taraza", "nechi", "elbagre", "zaragoza"]
    assert all(v == {"card_url": None, "cover_url": None} for v in data.values())
    etag = resp.headers["etag"]
    assert client.get("/api/municipalities/images", headers={"If-None-Match": etag}).status_code == 304
    assert client.put("/api/admin/municipalities/nechi/images", json={"card_url": url("nechi")}, headers=admin).status_code == 200
    after = client.get("/api/municipalities/images", headers={"If-None-Match": etag})
    assert after.status_code == 200 and after.headers["etag"] != etag
    assert after.json()["nechi"] == {"card_url": url("nechi"), "cover_url": None}
    # La pagina del municipio sigue resolviendo (la ruta de imagenes no la tapa).
    assert client.get("/api/municipalities/nechi").status_code == 200


def test_save_only_sent_fields_and_null_deletes(client, admin):
    put = lambda body: client.put("/api/admin/municipalities/caucasia/images", json=body, headers=admin)  # noqa: E731
    resp = put({"card_url": url("tarjeta"), "cover_url": url("portada")})
    assert resp.status_code == 200 and resp.headers["cache-control"] == "no-store"
    assert resp.json()["caucasia"] == {"card_url": url("tarjeta"), "cover_url": url("portada")}
    assert put({"cover_url": url("otra")}).json()["caucasia"] == {"card_url": url("tarjeta"), "cover_url": url("otra")}
    assert put({"card_url": None}).json()["caucasia"] == {"card_url": None, "cover_url": url("otra")}
    assert put({"cover_url": ""}).json()["caucasia"] == {"card_url": None, "cover_url": None}


def test_invalid_slug_and_urls(client, admin):
    assert client.put("/api/admin/municipalities/medellin/images", json={"card_url": url()}, headers=admin).status_code == 404
    bad = [url(folder="tejido/categorias"), url().replace("https", "http"), url().replace("tejido-test", "otra"),
           "https://example.com/tejido/municipios/x.jpg", "/images/municipios/caucasia/portada.jpg", "javascript:alert(1)"]
    for value in bad:
        assert client.put("/api/admin/municipalities/caucasia/images", json={"card_url": value}, headers=admin).status_code == 400, value
    assert client.get("/api/municipalities/images").json()["caucasia"] == {"card_url": None, "cover_url": None}


def test_only_admin(client, tokens):
    for who in ("gestor", "ciudadano"):
        assert client.put("/api/admin/municipalities/caucasia/images", json={"card_url": url()}, headers=auth_header(tokens, who)).status_code == 403
    assert client.put("/api/admin/municipalities/caucasia/images", json={"card_url": url()}).status_code == 403


def test_upload_scope_municipality(client, tokens, configured):
    sign = lambda h: client.post("/api/uploads/sign", json={"scope": "municipality"}, headers=h)  # noqa: E731
    resp = sign(auth_header(tokens, "admin"))
    assert resp.status_code == 200 and resp.json()["folder"] == "tejido/municipios"
    assert sign(auth_header(tokens, "gestor")).status_code == 403
    assert sign(auth_header(tokens, "ciudadano")).status_code == 403


# ─────────────────────────── datos rapidos ───────────────────────────

def snak(value):
    return {"datavalue": {"value": value}}


def claim(value, rank="normal", year=None):
    c = {"mainsnak": snak(value), "rank": rank}
    if year:
        c["qualifiers"] = {"P585": [snak({"time": f"+{year}-00-00T00:00:00Z", "precision": 9})]}
    return c


def amount(n, unit="1"):
    return {"amount": f"+{n}", "unit": unit}


def when(text, precision, calendar=mf.GREGORIAN):
    return {"time": f"+{text}T00:00:00Z", "precision": precision, "calendarmodel": calendar}


METRE = mf.METRE
COORDS = {"latitude": 7.98472, "longitude": -75.19806}


class FakeApis:
    """Respuestas simuladas por URL. fail: fuentes que lanzan error. calls: conteo por fuente."""

    def __init__(self, claims, elevation=53.0, temps=None):
        self.claims, self.elevation, self.temps = claims, elevation, temps if temps is not None else [27.2] * 365
        self.fail = set()
        self.calls = {"wikidata": 0, "elevation": 0, "climate": 0}

    def __call__(self, url, params):
        source = {mf.WIKIDATA_URL: "wikidata", mf.ELEVATION_URL: "elevation", mf.ARCHIVE_URL: "climate"}[url]
        self.calls[source] += 1
        if source in self.fail:
            raise TimeoutError("sin respuesta")
        if source == "wikidata":
            return {"entities": {params["ids"]: {"claims": self.claims}}}
        if source == "elevation":
            return {"elevation": [self.elevation]}
        assert params["start_date"] == "2025-01-01" and params["end_date"] == "2025-12-31"
        return {"daily": {"temperature_2m_mean": self.temps}}


def full_claims(**override):
    claims = {
        "P1082": [claim(amount(87532), year=2005), claim(amount(90213), rank="preferred", year=2018), claim(amount(1), rank="deprecated", year=2024)],
        "P571": [claim(when("1886-04-12", 11))],
        "P2044": [claim(amount(150, METRE))],
        "P625": [claim(COORDS)],
    }
    claims.update(override)
    return claims


@pytest.fixture
def apis(monkeypatch):
    fake = FakeApis(full_claims())
    monkeypatch.setattr(mf, "_get_json", fake)
    return fake


def facts(client, slug="caucasia"):
    resp = client.get(f"/api/municipalities/{slug}/facts")
    assert resp.status_code == 200, resp.text
    return resp.json()


def test_full_facts(client, apis, monkeypatch):
    monkeypatch.setattr(mf, "last_full_year", lambda today=None: 2025)
    data = facts(client)
    assert data == {
        "location": {"value": "Bajo Cauca, Antioquia", "lat": 7.98472, "lng": -75.19806, "source": "Wikidata"},
        "altitude": {"value": 150, "unit": "m", "source": "Wikidata"},
        "climate": {"value": 27, "year": 2025, "unit": "°C", "source": "Open-Meteo"},
        "population": {"value": 90213, "year": 2018, "source": "Wikidata"},
        "founded": {"value": "1886-04-12", "precision": "day", "source": "Wikidata"},
    }
    assert apis.calls["elevation"] == 0  # con altitud de Wikidata no se consulta Open-Meteo


def test_population_choice():
    pick = mf.pick_population
    assert pick([claim(amount(10), year=2005), claim(amount(20), rank="preferred", year=2001)]) == {"value": 20, "year": 2001}
    # Sin preferida: la de fecha mas reciente.
    assert pick([claim(amount(10), year=2005), claim(amount(30), year=2018), claim(amount(5))]) == {"value": 30, "year": 2018}
    # Sin fecha: el valor sin ano.
    assert pick([claim(amount(42112))]) == {"value": 42112, "year": None}
    assert pick([claim(amount(1), rank="deprecated", year=2024)]) is None
    assert pick([]) is None


def test_founded_precision():
    parse = mf.parse_founded
    assert parse([claim(when("1886-04-12", 11))]) == {"value": "1886-04-12", "precision": "day"}
    assert parse([claim(when("1576-00-00", 9, "http://www.wikidata.org/entity/Q1985786"))]) == {"value": "1576", "precision": "year"}
    assert parse([claim(when("1953-07-00", 10))]) == {"value": "1953-07", "precision": "month"}
    # Juliano con dia: solo el ano (no se inventa la conversion).
    assert parse([claim(when("1580-05-02", 11, "http://www.wikidata.org/entity/Q1985786"))]) == {"value": "1580", "precision": "year"}
    assert parse([claim(when("1900-00-00", 7))]) is None and parse([]) is None


def test_altitude_falls_back_to_open_meteo(client, monkeypatch):
    fake = FakeApis(full_claims(P2044=[]), elevation=97.6)
    monkeypatch.setattr(mf, "_get_json", fake)
    assert facts(client)["altitude"] == {"value": 98, "unit": "m", "source": "Open-Meteo"}
    # Altitud en otra unidad (pies): no se usa como metros.
    mf.clear_cache()
    fake.claims = full_claims(P2044=[claim(amount(500, "http://www.wikidata.org/entity/Q3710"))])
    assert facts(client)["altitude"]["source"] == "Open-Meteo"


def test_climate_average_and_incomplete_year(client, monkeypatch):
    monkeypatch.setattr(mf, "last_full_year", lambda today=None: 2025)
    fake = FakeApis(full_claims(), temps=[26.0] * 180 + [28.2] * 185 + [None])
    monkeypatch.setattr(mf, "_get_json", fake)
    assert facts(client)["climate"] == {"value": 27, "year": 2025, "unit": "°C", "source": "Open-Meteo"}
    mf.clear_cache()
    fake.temps = [27.0] * 100  # ano incompleto: no hay promedio anual
    assert "climate" not in facts(client)


def test_missing_values_are_omitted(client, monkeypatch):
    fake = FakeApis({"P1082": [], "P571": [], "P2044": [], "P625": []})
    monkeypatch.setattr(mf, "_get_json", fake)
    assert facts(client) == {}
    assert fake.calls["elevation"] == 0 and fake.calls["climate"] == 0  # sin coordenadas no hay Open-Meteo
    mf.clear_cache()
    fake.claims = {"P571": [claim(when("1653-00-00", 9))]}
    assert facts(client) == {"founded": {"value": "1653", "precision": "year", "source": "Wikidata"}}


def test_failure_serves_last_good_value_and_never_invents(client, monkeypatch):
    monkeypatch.setattr(mf, "last_full_year", lambda today=None: 2025)
    fake = FakeApis(full_claims())
    monkeypatch.setattr(mf, "_get_json", fake)
    now = 1_000_000.0
    good = mf.get_facts("caucasia", now=now)
    # Vencida la cache (8 dias) y caida la fuente: el ultimo valor bueno.
    fake.fail = {"wikidata", "climate"}
    later = now + 8 * mf.DAY + 31 * mf.DAY
    assert mf.get_facts("caucasia", now=later) == good
    # Sin valor previo y con la fuente caida: se omite (otro municipio, cache vacia).
    assert mf.get_facts("nechi", now=later) == {}
    # Tras una falla no se reintenta enseguida.
    calls = fake.calls["wikidata"]
    mf.get_facts("nechi", now=later + 60)
    assert fake.calls["wikidata"] == calls


def test_cache_expiry(monkeypatch):
    monkeypatch.setattr(mf, "last_full_year", lambda today=None: 2025)
    fake = FakeApis(full_claims())
    monkeypatch.setattr(mf, "_get_json", fake)
    now = 2_000_000.0
    mf.get_facts("taraza", now=now)
    mf.get_facts("taraza", now=now + 6 * mf.DAY)
    assert fake.calls == {"wikidata": 1, "elevation": 0, "climate": 1}
    fake.claims = full_claims(P1082=[claim(amount(41000), rank="preferred", year=2023)])
    fresh = mf.get_facts("taraza", now=now + 7 * mf.DAY + 1)
    assert fake.calls["wikidata"] == 2 and fake.calls["climate"] == 1 and fresh["population"] == {"value": 41000, "year": 2023, "source": "Wikidata"}
    mf.get_facts("taraza", now=now + 30 * mf.DAY + 1)
    assert fake.calls["climate"] == 2


def test_unknown_slug_is_404_and_etag(client, apis):
    assert client.get("/api/municipalities/medellin/facts").status_code == 404
    assert client.get("/api/municipalities/Caucasia/facts").status_code == 404
    resp = client.get("/api/municipalities/caucasia/facts")
    assert resp.headers["cache-control"] == "public, no-cache"
    assert client.get("/api/municipalities/caucasia/facts", headers={"If-None-Match": resp.headers["etag"]}).status_code == 304


def test_user_agent_has_no_personal_data():
    ua = settings.external_user_agent
    assert ua.startswith("TEJIDO-portal/1.0") and "@" not in ua
