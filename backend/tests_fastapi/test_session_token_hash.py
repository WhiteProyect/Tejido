"""El token de sesion solo se guarda como sha256 (core/security.py::hash_token); el cliente recibe el token en claro."""
import importlib.util
import uuid
from datetime import timedelta
from pathlib import Path

from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy import create_engine, select, text

from backend.service.core.config import settings
from backend.service.core.security import hash_token
from backend.service.db.session import get_db
from backend.service.main import app
from backend.service.models.tables import Session_ as SessionRow
from backend.service.services.auth import now_utc
from backend.tests_fastapi.test_parity import DEMO_USERS

ROOT = Path(__file__).resolve().parents[2]


def stored_tokens():
    gen = app.dependency_overrides[get_db]()
    db = next(gen)
    try:
        return set(db.execute(select(SessionRow.token)).scalars())
    finally:
        db.rollback()
        gen.close()


def login(client):
    return client.post("/api/auth/login", json=DEMO_USERS["ciudadano"]).json()["token"]


def me(client, token):
    return client.get("/api/me", headers={"Authorization": f"Bearer {token}"}).json()["user"]


def test_only_the_hash_is_stored_and_it_does_not_open_the_session(client):
    token = login(client)
    stored = stored_tokens()
    assert hash_token(token) in stored and token not in stored
    assert me(client, token)["role"] == "CIUDADANO"
    # Lo que se lee en la base no sirve como token.
    assert me(client, hash_token(token)) is None


def test_logout_closes_only_that_session(client):
    first, second = login(client), login(client)
    assert client.post("/api/auth/logout", headers={"Authorization": f"Bearer {first}"}).json() == {"ok": True}
    assert me(client, first) is None and me(client, second) is not None
    assert hash_token(first) not in stored_tokens()


def test_migration_keeps_sessions_open_and_does_not_hash_twice():
    path = ROOT / "backend" / "alembic" / "versions" / "d7f1a3b5c8e2_hash_del_token_de_sesion.py"
    spec = importlib.util.spec_from_file_location("migracion_hash_sesion", path)
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)
    assert migration.down_revision == "c2e4f6a8b0d1"

    direct_url = settings.database_url.replace("-pooler.", ".")
    schema = f"test_mig_{uuid.uuid4().hex[:10]}"
    admin_engine = create_engine(direct_url)
    with admin_engine.begin() as conn:
        conn.execute(text(f'CREATE SCHEMA "{schema}"'))
    engine = create_engine(direct_url, connect_args={"options": f"-csearch_path={schema}"})
    plain, already = "Abc_-123" * 5 + "xyz", hash_token("sesion abierta por el codigo nuevo")
    try:
        with engine.begin() as conn:
            conn.execute(text("CREATE TABLE sessions (token varchar PRIMARY KEY, user_id integer NOT NULL, expires_at timestamptz NOT NULL)"))
            conn.execute(text("INSERT INTO sessions VALUES (:a, 1, :at), (:b, 2, :at)"), {"a": plain, "b": already, "at": now_utc() + timedelta(hours=8)})
            for _ in range(2):
                with Operations.context(MigrationContext.configure(conn)):
                    migration.upgrade()
                rows = {row.user_id: row.token for row in conn.execute(text("SELECT user_id, token FROM sessions"))}
                assert rows == {1: hash_token(plain), 2: already}
            with Operations.context(MigrationContext.configure(conn)):
                migration.downgrade()
            assert conn.execute(text("SELECT count(*) FROM sessions")).scalar_one() == 0
    finally:
        engine.dispose()
        with admin_engine.begin() as conn:
            conn.execute(text(f'DROP SCHEMA IF EXISTS "{schema}" CASCADE'))
        admin_engine.dispose()
