"""En las escrituras el commit de get_db corre ANTES de enviar la respuesta (scope="function"). Con el de
FastAPI corre despues: si el commit fallaba, el usuario recibia 200 y no quedaba nada guardado."""
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.service.db.session import get_db
from backend.tests_fastapi.test_parity import auth_header, tokens  # noqa: F401


def _api_routes(routes):
    for route in routes:
        if isinstance(route, APIRoute):
            yield route
        else:
            nested = getattr(route, "original_router", None) or getattr(route, "router", None)
            yield from _api_routes(getattr(nested, "routes", None) or [])


def _get_db_scopes(dependant):
    for dep in dependant.dependencies:
        if dep.call is get_db:
            yield dep.scope
        yield from _get_db_scopes(dep)


def test_writes_commit_before_responding_and_each_route_uses_one_session(client):
    from backend.service.main import app

    reads, writes = {}, {}
    for route in _api_routes(app.routes):
        found = {scope or "request" for scope in _get_db_scopes(route.dependant)}
        if found:
            (reads if route.methods <= {"GET", "HEAD"} else writes)[f"{sorted(route.methods)} {route.path}"] = found
    assert len(reads) > 50 and len(writes) > 100
    # Un solo scope por ruta: dos abririan dos sesiones (y dos conexiones) en la misma peticion.
    assert {name: found for name, found in writes.items() if found != {"function"}} == {}
    assert {name: found for name, found in reads.items() if found != {"request"}} == {}

def test_a_failed_commit_is_an_error_and_not_a_200(client, tokens, monkeypatch):
    from backend.service.main import app

    headers = auth_header(tokens, "ciudadano")
    pub = client.get("/api/publications").json()[0]["id"]
    client.delete(f"/api/publications/{pub}/favorite", headers=headers)

    def failing_commit(self):
        raise RuntimeError("commit caido")

    with monkeypatch.context() as patch:
        patch.setattr(Session, "commit", failing_commit)
        resp = TestClient(app, raise_server_exceptions=False).post(f"/api/publications/{pub}/favorite", headers=headers)
    assert resp.status_code == 500
    assert resp.json()["error"] == "INTERNAL_ERROR"
    assert client.get(f"/api/publications/{pub}", headers=headers).json()["favorite"] is False
