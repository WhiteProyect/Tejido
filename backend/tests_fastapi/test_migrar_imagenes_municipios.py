"""scripts/migrar_imagenes_municipios.py sobre la rama de pruebas y una carpeta temporal (nunca la real).

Crea imagenes de ejemplo (caucasia, nechi y caceres, esta con card_url ya puesto por el "admin") en una carpeta
temporal con la misma forma que la real. La subida a Cloudinary se reemplaza por una funcion que devuelve URLs reales:
- una imagen publica que existe (la verificacion hace una solicitud real y recibe 200 image/*);
- una URL que no existe (la verificacion falla: ese municipio no se borra).
Requiere red solo para esa verificacion.
"""
import importlib.util
from pathlib import Path

import pytest
from sqlalchemy import delete

from backend.service.models.tables import MunicipalityImage
from backend.service.services import municipality_images
from backend.tests_fastapi.test_gestores_invites import schema_session

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "scripts" / "migrar_imagenes_municipios.py"
GOOD = "https://res.cloudinary.com/demo/image/upload/sample.jpg"
MISSING = "https://res.cloudinary.com/demo/image/upload/tejido-no-existe-9f3a.jpg"
ADMIN_CARD = "https://res.cloudinary.com/demo/image/upload/v1/tejido/municipios/caceres/subida-por-el-admin.jpg"


@pytest.fixture(scope="module")
def script():
    spec = importlib.util.spec_from_file_location("migrar_imagenes_municipios", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


# Imagen de ejemplo minima (JPEG): el script no lee el contenido, la subida se simula.
SAMPLE = bytes.fromhex("ffd8ffe000104a46494600010100000100010000ffd9")


def sample_folder(base, slugs):
    for slug in slugs:
        (base / slug).mkdir(parents=True)
        (base / slug / "portada.jpg").write_bytes(SAMPLE)
        (base / slug / ".gitkeep").write_bytes(b"")
    return base


@pytest.fixture
def copy_dir(tmp_path):
    return sample_folder(tmp_path / "municipios", ("caucasia", "nechi", "caceres"))


@pytest.fixture
def clean_rows(client):
    yield
    with schema_session() as db:
        db.execute(delete(MunicipalityImage))


def fake_upload(calls):
    def upload(path, folder, public_id):
        calls.append((path.parent.name, folder, public_id))
        return MISSING if path.parent.name == "nechi" else GOOD
    return upload


def test_upload_register_verify_and_delete_on_a_copy(client, script, copy_dir, clean_rows):
    real = script.MUNICIPIOS_DIR
    real_before = sorted(p.as_posix() for p in real.rglob("*")) if real.exists() else []
    with schema_session() as db:
        municipality_images.set_images(db, "caceres", {"card_url": ADMIN_CARD})
        db.commit()
        script.require_table(db)
        plan = script.build_plan(db, copy_dir)
        calls = []
        script.apply(db, plan, fake_upload(calls))
        assert sorted(calls) == [("caceres", "tejido/municipios/caceres", "portada"), ("caucasia", "tejido/municipios/caucasia", "portada"),
                                 ("nechi", "tejido/municipios/nechi", "portada")]
        rows = municipality_images.all_images(db)
        assert rows["caucasia"] == {"card_url": GOOD, "cover_url": GOOD}
        # Lo del admin no se toca: solo se llena el campo vacio.
        assert rows["caceres"] == {"card_url": ADMIN_CARD, "cover_url": GOOD}
        by_slug = {item.slug: item for item in plan}
        assert "card_url ya existía (no se tocó)" in by_slug["caceres"].status
        # Sin archivo y sin imagen: pendiente.
        assert by_slug["taraza"].error == "sin archivo local y con campos vacíos"

        script.verify(db, plan, script.real_fetch)  # solicitudes reales
        assert by_slug["caucasia"].verified and by_slug["caceres"].verified
        assert not by_slug["nechi"].verified and by_slug["nechi"].error.startswith("la URL respondió 404")

        removed_root = script.delete_locals(plan, copy_dir)
    assert not removed_root
    assert not (copy_dir / "caucasia").exists() and not (copy_dir / "caceres").exists()
    assert (copy_dir / "nechi" / "portada.jpg").is_file() and (copy_dir / "nechi" / ".gitkeep").is_file()
    assert by_slug["caucasia"].deleted == ["portada.jpg", ".gitkeep", "caucasia/"]
    assert script.report(plan, removed_root) == 1
    # La carpeta real no se toco.
    assert (sorted(p.as_posix() for p in real.rglob("*")) if real.exists() else []) == real_before


def test_idempotent_second_run_uploads_nothing(client, script, copy_dir, clean_rows):
    with schema_session() as db:
        calls = []
        script.apply(db, script.build_plan(db, copy_dir), fake_upload(calls))
        first = municipality_images.all_images(db)
        again = []
        plan = script.build_plan(db, copy_dir)
        script.apply(db, plan, fake_upload(again))
        assert again == [] and municipality_images.all_images(db) == first
        assert {item.slug: item.status for item in plan if item.slug in ("caucasia", "nechi", "caceres")} == {
            "caucasia": ["ya existía"], "nechi": ["ya existía"], "caceres": ["ya existía"]}


def test_root_folder_goes_when_all_six_are_verified(client, script, tmp_path, clean_rows):
    base = sample_folder(tmp_path / "municipios", ("caucasia", "caceres", "taraza", "nechi", "elbagre", "zaragoza"))
    with schema_session() as db:
        plan = script.build_plan(db, base)
        script.apply(db, plan, lambda path, folder, public_id: GOOD)
        ok = type("R", (), {"status_code": 200, "headers": {"content-type": "image/jpeg"}})()
        script.verify(db, plan, lambda url: ok)
        assert script.delete_locals(plan, base) is True
    assert not base.exists() and tmp_path.exists()


def test_failed_upload_keeps_the_files_and_the_rest_continues(client, script, copy_dir, clean_rows):
    def upload(path, folder, public_id):
        if path.parent.name == "caucasia":
            raise RuntimeError("Cloudinary caído")
        return GOOD
    with schema_session() as db:
        plan = script.build_plan(db, copy_dir)
        script.apply(db, plan, upload)
        by_slug = {item.slug: item for item in plan}
        assert by_slug["caucasia"].error.startswith("no se pudo subir") and municipality_images.all_images(db)["caucasia"]["card_url"] is None
        ok = type("R", (), {"status_code": 200, "headers": {"content-type": "image/jpeg"}})()
        script.verify(db, plan, lambda url: ok)
        script.delete_locals(plan, copy_dir)
    assert (copy_dir / "caucasia" / "portada.jpg").is_file()
    assert not (copy_dir / "nechi").exists()


def test_paths_outside_are_rejected(script, tmp_path):
    base = (tmp_path / "municipios").resolve()
    base.mkdir()
    with pytest.raises(ValueError):
        script._inside(base / ".." / "otra" / "portada.jpg", base)
    with pytest.raises(ValueError):
        script._inside(Path("C:/Windows/system.ini"), base)
    assert script._inside(base / "caucasia" / "portada.jpg", base) == base / "caucasia" / "portada.jpg"


def test_missing_table_stops(script, monkeypatch):
    class NoTable:
        def has_table(self, name):
            return False

    monkeypatch.setattr(script, "inspect", lambda bind: NoTable())
    with schema_session() as db, pytest.raises(script.MissingTable, match="b9d1f3a5c7e2"):
        script.require_table(db)
