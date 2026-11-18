"""Sube a Cloudinary las portadas locales de los municipios, las registra en municipality_images y, solo cuando
todo esta verificado, borra los archivos y carpetas locales.

Archivos: frontend/public/images/municipios/<slug>/portada.jpg (y su .gitkeep), uno por municipio.
Destino: Cloudinary, carpeta tejido/municipios/<slug> (la del scope "municipality"), public_id "portada".
La URL se guarda en los campos VACIOS de la fila (card_url y cover_url): lo que el admin ya subio no se toca.

Modos:
    py scripts/migrar_imagenes_municipios.py                                  # simulacro (no escribe nada)
    py scripts/migrar_imagenes_municipios.py --apply --yes                    # sube y registra
    py scripts/migrar_imagenes_municipios.py --apply --yes --borrar-locales   # ademas, verifica y borra

Verificacion antes de borrar (por municipio): la URL responde 200 con un tipo de imagen (solicitud real) y la
fila de la base la contiene. Si algo falla en un municipio, no se borra nada de el y se sigue con los demas.
Solo se borran portada.jpg, .gitkeep y la carpeta del municipio (si queda vacia) dentro de
frontend/public/images/municipios; la carpeta municipios solo si quedan borradas las seis.
Si la base no tiene la tabla municipality_images (migracion b9d1f3a5c7e2), se detiene sin crearla.
Las claves de Cloudinary y la URL de la base se leen de .env y nunca se imprimen.
"""
import argparse
import importlib.util
import sys
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import httpx  # noqa: E402
from sqlalchemy import inspect, select  # noqa: E402

from backend.service.db.session import SessionLocal  # noqa: E402
from backend.service.models.tables import MunicipalityImage  # noqa: E402
from backend.service.schemas.municipalities import MUNICIPALITY_LABELS  # noqa: E402
from backend.service.services import municipality_images  # noqa: E402

MUNICIPIOS_DIR = ROOT / "frontend" / "public" / "images" / "municipios"
FILE_NAME = "portada.jpg"
KEEP_NAME = ".gitkeep"
FOLDER = "tejido/municipios"
PUBLIC_ID = "portada"
FIELDS = ("card_url", "cover_url")
MIGRATION = "b9d1f3a5c7e2"


def _load_uploader():
    """upload_file de scripts/migrar_imagenes_a_cloudinary.py: la misma subida firmada (reglas de services/uploads.py)."""
    spec = importlib.util.spec_from_file_location("migrar_imagenes_a_cloudinary", ROOT / "scripts" / "migrar_imagenes_a_cloudinary.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.upload_file


class MissingTable(Exception):
    pass


@dataclass
class Item:
    slug: str
    path: Path
    current: dict                       # {card_url, cover_url} actuales en la base
    status: list = field(default_factory=list)
    url: str | None = None              # la URL que esta verificacion debe encontrar
    error: str | None = None
    verified: bool = False
    deleted: list = field(default_factory=list)

    @property
    def exists(self) -> bool:
        return self.path.is_file()

    @property
    def empty_fields(self) -> list[str]:
        return [name for name in FIELDS if not self.current.get(name)]


def require_table(db) -> None:
    if not inspect(db.get_bind()).has_table(MunicipalityImage.__tablename__):
        raise MissingTable(f"La base no tiene la tabla municipality_images: aplica antes la migracion {MIGRATION} "
                           "(py -m alembic upgrade head). El script no la crea.")


def build_plan(db, base_dir: Path = MUNICIPIOS_DIR) -> list[Item]:
    images = municipality_images.all_images(db)
    return [Item(slug=slug, path=base_dir / slug / FILE_NAME, current=dict(images[slug])) for slug in MUNICIPALITY_LABELS]


def apply(db, plan: list[Item], upload) -> None:
    """Sube cada archivo con campos vacios y guarda la URL en esos campos (commit por municipio: un error en
    uno no deshace los demas). Lo que ya tenia valor se reporta y no se toca."""
    for item in plan:
        if not item.empty_fields:
            item.status.append("ya existía")
            continue
        if not item.exists:
            item.error = "sin archivo local y con campos vacíos"
            continue
        try:
            url = upload(item.path, f"{FOLDER}/{item.slug}", PUBLIC_ID)
            fields = {name: url for name in item.empty_fields}
            municipality_images.set_images(db, item.slug, fields)
            db.commit()
        except Exception as exc:  # una subida o un guardado fallido no frena a los demas
            db.rollback()
            item.error = f"no se pudo subir o registrar: {exc}"
            continue
        kept = [name for name in FIELDS if name not in fields]
        item.status.append("subido")
        if kept:
            item.status.append(f"{', '.join(kept)} ya existía (no se tocó)")
        item.url = url
        item.current.update(fields)


def _is_image(url: str, fetch) -> tuple[bool, str]:
    try:
        response = fetch(url)
    except Exception as exc:
        return False, f"la URL no respondió ({type(exc).__name__})"
    kind = response.headers.get("content-type", "")
    if response.status_code != 200 or not kind.startswith("image/"):
        return False, f"la URL respondió {response.status_code} ({kind or 'sin tipo'})"
    return True, ""


def verify(db, plan: list[Item], fetch) -> None:
    """Por municipio: cada URL a comprobar (la subida ahora o, si ya existian, las de la fila) responde 200 con
    tipo de imagen y la fila de la base la contiene (se relee de la base)."""
    rows = {row.slug: row for row in db.execute(select(MunicipalityImage)).scalars()}
    for item in plan:
        if item.error:
            continue
        row = rows.get(item.slug)
        urls = [item.url] if item.url else [u for u in (item.current.get(name) for name in FIELDS) if u]
        if not urls or row is None:
            item.error = "no hay URL registrada para verificar"
            continue
        for url in dict.fromkeys(urls):
            if url not in (row.card_url, row.cover_url):
                item.error = "la fila de la base no contiene la URL subida"
                break
            ok, reason = _is_image(url, fetch)
            if not ok:
                item.error = reason
                break
        else:
            item.verified = True
            item.status.append("verificado")


def _inside(path: Path, base: Path) -> Path:
    """Ruta resuelta y validada: dentro de `base` (rechaza cualquier otra, enlaces incluidos)."""
    resolved = path.resolve(strict=False)
    if resolved != base and base not in resolved.parents:
        raise ValueError(f"ruta fuera de {base}: {path}")
    return resolved


def delete_locals(plan: list[Item], base_dir: Path = MUNICIPIOS_DIR) -> bool:
    """Borra portada.jpg, .gitkeep y la carpeta (si queda vacia) de cada municipio verificado. Devuelve True si
    se borro tambien la carpeta municipios (cuando ya no queda ninguna de las seis)."""
    base = base_dir.resolve(strict=False)
    for item in plan:
        if not item.verified:
            continue
        folder = _inside(base_dir / item.slug, base)
        if folder.parent != base or folder.name != item.slug:
            item.error = "ruta de carpeta inesperada: no se borró"
            continue
        try:
            for name in (FILE_NAME, KEEP_NAME):
                target = _inside(folder / name, base)
                if target.parent != folder:
                    raise ValueError(f"ruta inesperada: {target}")
                if target.is_file() and not target.is_symlink():
                    target.unlink()
                    item.deleted.append(name)
            if folder.is_dir() and not any(folder.iterdir()):
                folder.rmdir()
                item.deleted.append(f"{item.slug}/")
        except Exception as exc:
            item.error = f"no se pudo borrar: {exc}"
            continue
        if item.deleted:
            item.status.append("borrado")
    if base.is_dir() and not any((base / slug).exists() for slug in MUNICIPALITY_LABELS) and not any(base.iterdir()):
        base.rmdir()
        return True
    return False


def _size(path: Path) -> str:
    return f"{path.stat().st_size / 1024:.0f} KB" if path.is_file() else "no existe"


def describe_dry_run(plan: list[Item] | None, base_dir: Path = MUNICIPIOS_DIR, table_error: str | None = None) -> None:
    slugs = list(MUNICIPALITY_LABELS)
    print(f"Simulacro: no se sube, registra ni borra nada.\nCarpeta: {base_dir.relative_to(ROOT) if base_dir.is_relative_to(ROOT) else base_dir}")
    if table_error:
        print(f"\nAVISO: {table_error}\n(El simulacro sigue sin leer la base: no se sabe si el admin ya subió imágenes.)")
    for slug in slugs:
        path = base_dir / slug / FILE_NAME
        keep = base_dir / slug / KEEP_NAME
        item = next((i for i in plan or [] if i.slug == slug), None)
        print(f"\n  {slug}: {FILE_NAME} [{_size(path)}]" + (f" + {KEEP_NAME}" if keep.is_file() else ""))
        if item is None:
            print("     base: sin leer")
            empty = list(FIELDS)
        else:
            print(f"     base: card_url={'con valor' if item.current.get('card_url') else 'vacío'}, cover_url={'con valor' if item.current.get('cover_url') else 'vacío'}")
            empty = item.empty_fields
        if not empty:
            print("     subiría: nada (los dos campos ya tienen imagen; no se sobrescriben)")
        elif not path.is_file():
            print("     subiría: nada (no hay archivo local) -> quedaría pendiente")
        else:
            print(f"     subiría: {FILE_NAME} a {FOLDER}/{slug}/{PUBLIC_ID} y la guardaría en {', '.join(empty)}")
        print(f"     borraría (con --borrar-locales y verificación OK): {FILE_NAME}, {KEEP_NAME} y la carpeta {slug}/ si queda vacía")
    print("\n  Y la carpeta municipios/ si quedan borradas las seis.")


def report(plan: list[Item], removed_root: bool) -> int:
    print("\nResultado por municipio:")
    for item in plan:
        state = " / ".join(item.status) if item.status else "sin cambios"
        print(f"  {item.slug:<9} {state}" + (f"  | ERROR: {item.error}" if item.error else ""))
    count = lambda word: sum(1 for item in plan if any(s.startswith(word) for s in item.status))  # noqa: E731
    pending = [item for item in plan if item.error]
    print(f"\nTotales: subidos {count('subido')} · ya existían {count('ya existía')} · verificados {count('verificado')} · "
          f"borrados {count('borrado')} · con error {len(pending)}" + (" · carpeta municipios/ borrada" if removed_root else ""))
    if pending:
        print("Pendientes: " + "; ".join(f"{item.slug} ({item.error})" for item in pending))
    return 1 if pending else 0


def real_fetch(url: str):
    return httpx.get(url, timeout=15, follow_redirects=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--apply", action="store_true", help="sube a Cloudinary y registra en la base")
    parser.add_argument("--yes", action="store_true", help="confirma --apply (escribe en la base y publica en Cloudinary)")
    parser.add_argument("--borrar-locales", action="store_true", help="tras verificar, borra los archivos locales (requiere --apply --yes)")
    args = parser.parse_args()
    if args.borrar_locales and not (args.apply and args.yes):
        parser.error("--borrar-locales requiere --apply --yes")
    if args.apply and not args.yes:
        parser.error("--apply requiere --yes")

    db = SessionLocal()
    try:
        try:
            require_table(db)
        except MissingTable as exc:
            if args.apply:
                print(f"DETENIDO: {exc}")
                sys.exit(2)
            describe_dry_run(None, table_error=str(exc))
            return
        plan = build_plan(db)
        if not args.apply:
            describe_dry_run(plan)
            return
        apply(db, plan, _load_uploader())
        removed_root = False
        if args.borrar_locales:
            verify(db, plan, real_fetch)
            removed_root = delete_locals(plan)
        sys.exit(report(plan, removed_root))
    finally:
        db.close()


if __name__ == "__main__":
    main()
