"""Municipio de publicaciones y artistas (Entrega 1 de "Pantallas de municipio").

- Obligatorio al crear y editar (422 MUNICIPALITY_REQUIRED) en todos los tipos y roles; moderar no
  lo exige.
- Filtros ?municipality= y GET /api/municipalities/{slug} (solo lo publico, sin claves privadas).
- La migracion c5e8a1d4f7b2, en un schema aparte: CHECK, indice y reversible.
- La migracion 086989c85c1c: NOT NULL en las dos tablas, reversible.
"""
import importlib.util
import json
import uuid
from pathlib import Path

import pytest
from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import create_engine, select, text
from sqlalchemy.exc import IntegrityError

from backend.service.core.config import settings
from backend.service.models.tables import OpportunityType, PlaceCategory, TalentProfile
from backend.service.services import municipalities as municipality_service
from backend.tests_fastapi.test_branches import admin, branch_cleanup, gestor, join, leader, sent  # noqa: F401
from backend.tests_fastapi.test_gestor_category import body, category_ids  # noqa: F401
from backend.tests_fastapi.test_gestores_invites import schema_session
from backend.tests_fastapi.test_home_carousel import Content, db  # noqa: F401
from backend.tests_fastapi.test_parity import tokens  # noqa: F401

ROOT = Path(__file__).resolve().parents[2]
KINDS = ("HISTORIA", "EVENTO", "OPORTUNIDAD", "TALENTO", "INICIATIVA", "LUGAR")
PRIVATE_KEYS = {"email", "author_id", "user_id", "created_by", "representative_user_id", "moderation_note",
                "status", "deleted", "author"}


def publication(category_ids, kind, title, **extra):
    data = body(category_ids, title, **extra)
    data.update(kind=kind, category_id=category_ids[kind])
    if kind in ("EVENTO", "LUGAR"):  # punto exacto obligatorio
        data.update({"latitude": 7.9847, "longitude": -75.1953})
    if kind == "LUGAR":  # categoria de lugar y direccion obligatorias
        with schema_session() as session:
            data["place_category_id"] = session.execute(select(PlaceCategory.id).order_by(PlaceCategory.id).limit(1)).scalar_one()
        data["location"] = "Calle 20 # 5-10"
    if kind == "OPORTUNIDAD":  # tipo, quien convoca y enlace son obligatorios en las oportunidades
        with schema_session() as session:
            data["opportunity_type_id"] = session.execute(select(OpportunityType.id).order_by(OpportunityType.id).limit(1)).scalar_one()
        data.update(organizer="Casa de la Cultura", link="https://ejemplo.co/convocatoria")
    return data


def walk_keys(value):
    if isinstance(value, dict):
        for key, item in value.items():
            yield key
            yield from walk_keys(item)
    elif isinstance(value, list):
        for item in value:
            yield from walk_keys(item)


# ─────────────────────────── publicaciones ───────────────────────────

@pytest.fixture
def roles(client, tokens, admin, sent, branch_cleanup):  # noqa: F811
    """Quien publica: admin, gestor (de otra rama), lider y participante de la rama TEATRO."""
    branch_cleanup.extend(["TEATRO", "DANZA"])
    lead_h, _, _ = leader(client, admin, "TEATRO", "Lider Municipio")
    part_h, _, _ = join(client, admin, lead_h, "TEATRO", "Participante Municipio")
    gest_h, _, _ = gestor(client, admin, "DANZA", "Gestora Municipio")
    return {"admin": admin, "gestor": gest_h, "lider": lead_h, "participante": part_h}


def test_publication_requires_valid_municipality_for_every_role_and_kind(client, category_ids, roles):  # noqa: F811
    for role, headers in roles.items():
        for kind in KINDS:
            title = f"Municipio {role} {kind} {uuid.uuid4().hex[:4]}"
            if kind == "LUGAR" and role in ("gestor", "participante"):  # solo admin y lider crean lugares
                resp = client.post("/api/publications", json=publication(category_ids, kind, title), headers=headers)
                assert resp.status_code == 403 and resp.json()["message"] == "Solo el equipo de TEJIDO y los líderes pueden agregar lugares"
                continue
            for bad in ({}, {"municipality": ""}, {"municipality": "medellin"}):
                data = publication(category_ids, kind, title)
                data.pop("municipality")
                resp = client.post("/api/publications", json={**data, **bad}, headers=headers)
                assert resp.status_code == 422, (role, kind, bad, resp.text)
                assert resp.json() == {"error": "MUNICIPALITY_REQUIRED", "message": "Elige el municipio de la publicación"}
            created = client.post("/api/publications", json=publication(category_ids, kind, title, municipality=" Nechi "),
                                  headers=headers)
            assert created.status_code == 201, (role, kind, created.text)
            detail = client.get(f"/api/publications/{created.json()['id']}", headers=headers).json()
            assert detail["municipality"] == "nechi"


def test_editing_a_publication_requires_the_municipality(client, category_ids, roles):  # noqa: F811
    part_h = roles["participante"]
    pub = client.post("/api/publications", json=publication(category_ids, "HISTORIA", "Con municipio"),
                      headers=part_h).json()["id"]
    data = publication(category_ids, "HISTORIA", "Con municipio, editada")
    data.pop("municipality")
    assert client.put(f"/api/publications/{pub}", json=data, headers=part_h).status_code == 422
    edited = client.put(f"/api/publications/{pub}", json={**data, "municipality": "caceres"}, headers=part_h)
    assert edited.status_code == 200, edited.text
    assert client.get(f"/api/publications/{pub}", headers=part_h).json()["municipality"] == "caceres"


def test_publication_filter_by_municipality(client, category_ids, admin):  # noqa: F811
    title = f"Solo en Taraza {uuid.uuid4().hex[:6]}"
    pub = client.post("/api/publications", json=publication(category_ids, "EVENTO", title, municipality="taraza", publish=True),
                      headers=admin).json()["id"]
    listed = client.get("/api/publications?municipality=taraza").json()
    assert pub in [p["id"] for p in listed] and {p["municipality"] for p in listed} == {"taraza"}
    assert pub not in [p["id"] for p in client.get("/api/publications?municipality=caucasia").json()]
    bad = client.get("/api/publications?municipality=Medellin")
    assert bad.status_code == 422 and bad.json()["error"] == "INVALID_MUNICIPALITY"


# ─────────────────────────── artistas ───────────────────────────

def test_artist_requires_municipality_and_keeps_the_sello(client, admin):  # noqa: F811
    name = f"Artista Municipio {uuid.uuid4().hex[:6]}"
    for bad in ({}, {"municipality": ""}, {"municipality": "bello"}):
        resp = client.post("/api/artists", json={"moneystack": True, "stage_name": name, **bad}, headers=admin)
        assert resp.status_code == 422, resp.text
        assert resp.json() == {"error": "MUNICIPALITY_REQUIRED", "message": "Elige el municipio del artista"}
    created = client.post("/api/artists", json={"moneystack": True, "stage_name": name, "municipality": "ZARAGOZA"}, headers=admin)
    assert created.status_code == 201, created.text
    artist_id, slug = created.json()["id"], created.json()["slug"]
    profile = client.get(f"/api/artists/{slug}").json()["artist"]
    assert profile["municipality"] == "zaragoza" and profile["moneystack"] is True
    external = client.post("/api/artists", json={"stage_name": f"{name} externo", "municipality": "nechi", "moneystack": False},
                           headers=admin).json()
    assert client.get(f"/api/artists/{external['slug']}").json()["artist"]["moneystack"] is False

    # Editar: si viene, debe ser valido; no se puede vaciar.
    for bad in ("", "medellin", None):
        assert client.put(f"/api/artists/{artist_id}", json={"municipality": bad}, headers=admin).status_code in (400, 422)
    ok = client.put(f"/api/artists/{artist_id}", json={"genre": "Champeta", "municipality": "caceres"}, headers=admin)
    assert ok.status_code == 200, ok.text
    assert client.get(f"/api/artists/{slug}").json()["artist"]["municipality"] == "caceres"

    # Listados: municipio y sello en la respuesta; filtro por municipio.
    listed = client.get("/api/artists?municipality=caceres").json()
    assert slug in [a["slug"] for a in listed] and {a["municipality"] for a in listed} == {"caceres"}
    assert all("moneystack" in a for a in client.get("/api/artists").json())
    assert client.get("/api/artists?municipality=xx").status_code == 422
    home = client.get("/api/artists/home").json()
    assert "municipality" in home["artist"] and "moneystack" in home["artist"]


# ─────────────────────────── /api/municipalities/{slug} ───────────────────────────

def test_municipality_page_only_public_content(db):  # noqa: F811
    content = Content(db)
    visible = content.publication(kind="EVENTO", municipality="elbagre", location="Plaza de El Bagre")
    hidden = [content.publication(municipality="elbagre", status=s) for s in ("DRAFT", "REVIEW", "REJECTED")]
    hidden.append(content.publication(municipality="elbagre", deleted=True))
    other = content.publication(municipality="nechi")
    talent = content.talent()
    draft_talent = content.talent(status="REVIEW")
    for row in (talent, draft_talent):
        row.origin = "elbagre"
    active = content.artist("Bagreno")
    inactive = content.artist("Archivado", active=False)
    for row in (active, inactive):
        row.municipality = "elbagre"
    db.flush()

    page = municipality_service.municipality_page(db, "elbagre")
    assert page["slug"] == "elbagre"
    assert [p["id"] for p in page["publications"]] == [visible.id]
    assert not {p.id for p in [*hidden, other]} & {p["id"] for p in page["publications"]}
    assert [t["slug"] for t in page["talent"]] == [talent.slug] and draft_talent.slug not in json.dumps(page)
    assert [a["slug"] for a in page["artists"]] == [active.slug]
    assert page["counts"] == {"publications": 1, "talent": 1, "artists": 1}
    card = page["publications"][0]
    assert set(card) == {"id", "title", "summary", "image", "kind", "cultural_category", "location", "start_date", "municipality"}
    assert set(page["artists"][0]) == {"slug", "stage_name", "image", "genre", "moneystack", "municipality"}
    assert not PRIVATE_KEYS & set(walk_keys(page))
    assert "@" not in json.dumps(page, default=str)

    empty = municipality_service.municipality_page(db, "zaragoza")
    assert empty["publications"] == [] and empty["talent"] == [] and empty["artists"] == []
    assert empty["counts"] == {"publications": 0, "talent": 0, "artists": 0}


def test_municipality_endpoint(client):
    resp = client.get("/api/municipalities/caucasia")
    assert resp.status_code == 200
    assert resp.headers["cache-control"] == "public, max-age=120"
    data = resp.json()
    assert set(data) == {"slug", "counts", "publications", "talent", "artists"}
    assert not PRIVATE_KEYS & set(walk_keys(data)) and "@" not in resp.text
    for slug in ("medellin", "Caucasia", "caucasia ", "1"):
        assert client.get(f"/api/municipalities/{slug}").status_code == 404, slug


# ─────────────────────────── migracion ───────────────────────────

def test_migration_adds_checked_columns_and_is_reversible():
    path = ROOT / "backend" / "alembic" / "versions" / "c5e8a1d4f7b2_municipio_en_publicaciones_y_artistas.py"
    spec = importlib.util.spec_from_file_location("migracion_municipio", path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)

    direct_url = settings.database_url.replace("-pooler.", ".")
    schema = f"test_mig_{uuid.uuid4().hex[:10]}"
    admin_engine = create_engine(direct_url)
    with admin_engine.begin() as conn:
        conn.execute(text(f'CREATE SCHEMA "{schema}"'))
    engine = create_engine(direct_url, connect_args={"options": f"-csearch_path={schema}"})
    try:
        with engine.begin() as conn:
            conn.execute(text("CREATE TABLE publications (id serial PRIMARY KEY, title varchar NOT NULL)"))
            conn.execute(text("CREATE TABLE artists (id serial PRIMARY KEY, stage_name varchar NOT NULL)"))
            conn.execute(text("INSERT INTO publications (title) VALUES ('Antigua')"))
            conn.execute(text("INSERT INTO artists (stage_name) VALUES ('Antiguo')"))
            with Operations.context(MigrationContext.configure(conn)):
                migration.upgrade()
            # No rellena: las existentes quedan sin municipio; el sello queda en true.
            assert conn.execute(text("SELECT municipality FROM publications")).scalar_one() is None
            assert conn.execute(text("SELECT municipality, moneystack FROM artists")).one() == (None, True)
            conn.execute(text("UPDATE publications SET municipality = 'nechi'"))
            indexes = {r[0] for r in conn.execute(text("SELECT indexname FROM pg_indexes WHERE schemaname = current_schema()"))}
            assert {"ix_publications_municipality", "ix_artists_municipality"} <= indexes
        for table in ("publications", "artists"):
            with pytest.raises(IntegrityError):
                with engine.begin() as conn:
                    conn.execute(text(f"UPDATE {table} SET municipality = 'medellin'"))
        with engine.begin() as conn:
            with Operations.context(MigrationContext.configure(conn)):
                migration.downgrade()
            for table, base in (("publications", {"id", "title"}), ("artists", {"id", "stage_name"})):
                columns = {r[0] for r in conn.execute(text(
                    "SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = :t"),
                    {"t": table})}
                assert columns == base
    finally:
        engine.dispose()
        with admin_engine.begin() as conn:
            conn.execute(text(f'DROP SCHEMA IF EXISTS "{schema}" CASCADE'))
        admin_engine.dispose()


def test_migration_makes_municipality_required_and_is_reversible():
    path = ROOT / "backend" / "alembic" / "versions" / "086989c85c1c_municipio_obligatorio.py"
    spec = importlib.util.spec_from_file_location("migracion_municipio_obligatorio", path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)

    direct_url = settings.database_url.replace("-pooler.", ".")
    schema = f"test_mig_{uuid.uuid4().hex[:10]}"
    admin_engine = create_engine(direct_url)
    with admin_engine.begin() as conn:
        conn.execute(text(f'CREATE SCHEMA "{schema}"'))
    engine = create_engine(direct_url, connect_args={"options": f"-csearch_path={schema}"})

    def nullable(conn):
        return dict(conn.execute(text(
            "SELECT table_name, is_nullable FROM information_schema.columns "
            "WHERE table_schema = current_schema() AND column_name = 'municipality'")).all())
    try:
        with engine.begin() as conn:
            for table in ("publications", "artists"):
                conn.execute(text(f"CREATE TABLE {table} (id serial PRIMARY KEY, municipality varchar)"))
                conn.execute(text(f"INSERT INTO {table} (municipality) VALUES ('caucasia')"))
            with Operations.context(MigrationContext.configure(conn)):
                migration.upgrade()
            assert nullable(conn) == {"publications": "NO", "artists": "NO"}
        for table in ("publications", "artists"):
            with pytest.raises(IntegrityError):
                with engine.begin() as conn:
                    conn.execute(text(f"INSERT INTO {table} (municipality) VALUES (NULL)"))
        with engine.begin() as conn:
            with Operations.context(MigrationContext.configure(conn)):
                migration.downgrade()
            assert nullable(conn) == {"publications": "YES", "artists": "YES"}
    finally:
        engine.dispose()
        with admin_engine.begin() as conn:
            conn.execute(text(f'DROP SCHEMA IF EXISTS "{schema}" CASCADE'))
        admin_engine.dispose()
