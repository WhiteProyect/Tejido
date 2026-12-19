import logging
from typing import Literal, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.service.api.deps import get_current_user, get_current_user_for_write, require_roles
from backend.service.db.session import get_db
from backend.service.errors import AppError
from backend.service.models.tables import Organization, Role, User
from backend.service.schemas.branches import LeaderInput, PromoteLeaderInput
from backend.service.schemas.organizations import GestorCreateInput, GestorUpdateInput
from backend.service.schemas.admin_users import MakeGestorInput, MoveBranchInput, PulsoInput, UserUpdateInput
from backend.service.services import artists as artists_service
from backend.service.services import branches as branch_service
from backend.service.services import cultural_branches
from backend.service.services import email as email_service
from backend.service.services import notifications
from backend.service.services import admin_pulso as pulso_service
from backend.service.services import org_profiles
from backend.service.services import users as users_service
from backend.service.services.auth import now_utc
from backend.service.services.invites import create_invite, invite_link, unusable_password_hash
from backend.service.services.serialization import rows_to_dicts

router = APIRouter(prefix="/api/admin")
logger = logging.getLogger("tejido.api")

ADMIN_ONLY = "Acceso administrativo requerido"


@router.get("/stats")
def stats(user: Optional[dict] = Depends(get_current_user), db: Session = Depends(get_db)):
    """Conteos del Pulso: todas las claves del catalogo (services/admin_pulso.py)."""
    require_roles(user, ("ADMIN",), "Acceso administrativo requerido")
    return pulso_service.compute_stats(db)


@router.get("/preferences/pulso")
def get_pulso(user: Optional[dict] = Depends(get_current_user), db: Session = Depends(get_db)):
    """Tarjetas visibles del Pulso de ESTE admin, en orden (o el default si no hay fila): {pulso, is_default, catalog, max}."""
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    return pulso_service.get_pulso(db, user["id"])


@router.put("/preferences/pulso")
def put_pulso(payload: PulsoInput, user: Optional[dict] = Depends(get_current_user_for_write), db: Session = Depends(get_db, scope="function")):
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    result = pulso_service.save_pulso(db, user["id"], payload.pulso)
    db.commit()
    return result


@router.delete("/preferences/pulso")
def delete_pulso(user: Optional[dict] = Depends(get_current_user_for_write), db: Session = Depends(get_db, scope="function")):
    """Restablece el Pulso por defecto (borra la fila)."""
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    result = pulso_service.reset_pulso(db, user["id"])
    db.commit()
    return result


# ---------------------------------------------------------------------------
# Gestores: alta por invitacion, listado, edicion y reenvio.
# ---------------------------------------------------------------------------

def _gestor_role_id(db: Session) -> int:
    return db.execute(select(Role.id).where(Role.name == "GESTOR")).scalar_one()


def _send_invite(user: User, token: str) -> tuple[str, bool]:
    """Intenta mandar el correo. Si falla (sin API key, red, dominio sin verificar) no
    rompe el alta: se loguea y el admin recibe el link para compartirlo a mano."""
    link = invite_link(token)
    try:
        email_service.send_invite_email(user.email, user.name, link)
        return link, True
    except Exception:
        logger.exception("No se pudo enviar la invitacion a user_id=%s", user.id)
        return link, False


def _get_gestor(db: Session, gestor_id: int) -> User:
    user = db.execute(
        select(User).join(Role, Role.id == User.role_id).where(User.id == gestor_id, Role.name == "GESTOR")
    ).scalar_one_or_none()
    if user is None:
        raise AppError(404, "NOT_FOUND", "Gestor no encontrado")
    return user


def _status(active: bool, invited: bool) -> str:
    # ACTIVO, INVITADO (aun no acepta la invitacion) o INACTIVO (desactivado por el admin): ver services/users.py.
    return users_service.status_of(active, invited)


@router.post("/gestores")
def create_gestor(payload: GestorCreateInput, background_tasks: BackgroundTasks,
                  user: Optional[dict] = Depends(get_current_user_for_write), db: Session = Depends(get_db, scope="function")):
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    cultural_branches.require_branch(db, payload.branch)
    if db.execute(select(User.id).where(func.lower(User.email) == payload.email)).first():
        raise AppError(409, "EMAIL_IN_USE", "Ya existe una cuenta con ese correo")

    gestor = User(
        role_id=_gestor_role_id(db), name=payload.name, email=payload.email,
        password_hash=unusable_password_hash(), active=False, created_at=now_utc(),
    )
    db.add(gestor)
    db.flush()
    if payload.is_leader and branch_service.current_leader_row(db, payload.branch):
        raise AppError(409, "LEADER_EXISTS", "Esa rama ya tiene líder: quítale el liderazgo antes de nombrar otro")
    organization = Organization(
        user_id=gestor.id, name=payload.organization_name, branch=payload.branch, contact=payload.contact,
        is_leader=payload.is_leader,
    )
    org_profiles.ensure_slug(db, organization)
    db.add(organization)
    db.flush()
    token = create_invite(db, gestor.id)
    # Commit antes de enviar: el link del correo siempre apunta a un token ya guardado.
    db.commit()

    link, email_sent = _send_invite(gestor, token)
    if payload.is_leader:
        background_tasks.add_task(notifications.notify_leader_appointed, gestor.email, gestor.name,
                                  cultural_branches.label_of(db, payload.branch))
    return {"user_id": gestor.id, "organization_id": organization.id, "invite_link": link, "email_sent": email_sent}


@router.get("/gestores")
def list_gestores(user: Optional[dict] = Depends(get_current_user), db: Session = Depends(get_db)):
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    rows = db.execute(
        select(User.id, User.name, User.email, User.active, User.created_at,
               Organization.id.label("organization_id"), Organization.name.label("organization_name"),
               Organization.branch, Organization.contact, Organization.photo_url, Organization.is_leader,
               Organization.slug, Organization.profile_hidden, users_service._invited().label("invited"))
        .join(Role, Role.id == User.role_id)
        .join(Organization, Organization.user_id == User.id, isouter=True)
        .where(Role.name == "GESTOR")
        .order_by(User.created_at.desc(), User.id.desc())
    ).all()
    gestores = rows_to_dicts(rows)
    for g in gestores:
        g["status"] = _status(g["active"], g.pop("invited"))
    return gestores


@router.patch("/gestores/{gestor_id}")
def update_gestor(gestor_id: int, payload: GestorUpdateInput, user: Optional[dict] = Depends(get_current_user_for_write),
                  db: Session = Depends(get_db, scope="function")):
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    gestor = _get_gestor(db, gestor_id)
    sent = payload.model_fields_set

    if "active" in sent and payload.active is not None:
        gestor.active = payload.active
    org_fields = {f: getattr(payload, f) for f in ("organization_name", "branch", "contact", "photo_url") if f in sent}
    if org_fields:
        organization = db.execute(select(Organization).where(Organization.user_id == gestor.id)).scalars().first()
        if organization is None:
            if not org_fields.get("organization_name"):
                raise AppError(400, "VALIDATION", "El gestor no tiene organizacion: envia organization_name para crearla")
            organization = Organization(user_id=gestor.id, name=org_fields["organization_name"])
            org_profiles.ensure_slug(db, organization)
            db.add(organization)
        if org_fields.get("organization_name"):
            organization.name = org_fields["organization_name"]
        if org_fields.get("branch"):
            cultural_branches.require_branch(db, org_fields["branch"], current=organization.branch)
            if organization.is_leader and org_fields["branch"] != organization.branch:
                raise AppError(409, "IS_LEADER", "Este gestor es líder de su rama: quita primero el liderazgo para cambiarlo de rama")
            organization.branch = org_fields["branch"]
        if "contact" in org_fields:
            organization.contact = org_fields["contact"] or None
        if "photo_url" in org_fields:
            organization.photo_url = org_fields["photo_url"] or None
    if "profile_hidden" in sent and payload.profile_hidden is not None:
        organization = db.execute(select(Organization).where(Organization.user_id == gestor.id)).scalars().first()
        if organization is None:
            raise AppError(409, "NO_ORGANIZATION", "Este gestor no tiene organización ni perfil público")
        organization.profile_hidden = payload.profile_hidden
    db.flush()
    return {"ok": True, "id": gestor.id, "active": gestor.active, "status": users_service.get_user(db, gestor.id)["status"]}


@router.get("/artists")
def list_artists(status: Optional[str] = Query(default=None), user: Optional[dict] = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Todos los artistas, tambien archivados y en revision (la web publica solo ve los activos y
    publicados). status=REVIEW lista los que esperan aprobacion."""
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    status = (status or "").strip().upper() or None
    if status and status not in artists_service.STATUSES:
        raise AppError(422, "INVALID_STATUS", "El estado debe ser PUBLISHED, REVIEW o REJECTED")
    return artists_service.list_artists_admin(db, status)


@router.get("/artists/{artist_id:int}")
def artist_detail(artist_id: int, user: Optional[dict] = Depends(get_current_user), db: Session = Depends(get_db)):
    """Un artista completo para editarlo, aunque este archivado o tenga canciones en borrador."""
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    data = artists_service.get_artist_admin_detail(db, artist_id)
    if not data:
        raise AppError(404, "NOT_FOUND", "Artista no encontrado")
    return data


@router.post("/gestores/{gestor_id}/resend-invite")
def resend_invite(gestor_id: int, user: Optional[dict] = Depends(get_current_user_for_write), db: Session = Depends(get_db, scope="function")):
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    gestor = _get_gestor(db, gestor_id)
    if gestor.active:
        raise AppError(409, "ALREADY_ACTIVE", "El gestor ya activo su cuenta")
    token = create_invite(db, gestor.id)
    db.commit()
    link, email_sent = _send_invite(gestor, token)
    return {"user_id": gestor.id, "invite_link": link, "email_sent": email_sent}


# ---------------------------------------------------------------------------
# Usuarios (solo ADMIN): por ahora solo la busqueda de ciudadanos (services/users.py).
# ---------------------------------------------------------------------------

@router.get("/users")
def list_users(q: Optional[str] = Query(default=None), role: Optional[str] = Query(default=None), status: Optional[str] = Query(default=None),
               branch: Optional[str] = Query(default=None), page: int = Query(default=1), page_size: int = Query(default=users_service.DEFAULT_PAGE_SIZE),
               user: Optional[dict] = Depends(get_current_user), db: Session = Depends(get_db)):
    """Listado paginado (alta mas reciente primero) con q (nombre o correo), role, status y branch, y el
    conteo por rol con los demas filtros: {items, total, page, page_size, counts}."""
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    text = (q or "").strip()
    if text and len(text) < users_service.MIN_QUERY:
        raise AppError(422, "QUERY_TOO_SHORT", f"Escribe al menos {users_service.MIN_QUERY} caracteres para buscar")
    role = (role or "").strip().upper() or None
    if role and role not in users_service.ROLES:
        raise AppError(422, "INVALID_ROLE", "El rol debe ser ADMIN, GESTOR o CIUDADANO")
    status = (status or "").strip().upper() or None
    if status and status not in users_service.STATUSES:
        raise AppError(422, "INVALID_STATUS", "El estado debe ser ACTIVO, INACTIVO o INVITADO")
    branch = branch_service.require_valid_branch(db, branch) if (branch or "").strip() else None
    if page < 1:
        raise AppError(422, "INVALID_PAGE", "La página empieza en 1")
    if page_size < 1 or page_size > users_service.MAX_PAGE_SIZE:
        raise AppError(422, "INVALID_PAGE_SIZE", f"El tamaño de página debe estar entre 1 y {users_service.MAX_PAGE_SIZE}")
    return users_service.list_users(db, user["id"], q=text or None, role=role, status=status, branch=branch, page=page, page_size=page_size)


@router.get("/users/{user_id:int}")
def user_detail(user_id: int, user: Optional[dict] = Depends(get_current_user), db: Session = Depends(get_db)):
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    return users_service.user_detail(db, user_id, user["id"])


@router.patch("/users/{user_id:int}")
def update_user(user_id: int, payload: UserUpdateInput, user: Optional[dict] = Depends(get_current_user_for_write), db: Session = Depends(get_db, scope="function")):
    """Nombre, municipio y activo (el correo no se edita). Devuelve el usuario y leadership_cleared."""
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    fields = {name: getattr(payload, name) for name in payload.model_fields_set}
    result = users_service.update_user(db, user["id"], user_id, fields)
    db.commit()
    return {**users_service.get_user(db, user_id, user["id"]), **result}


def _leader_change(db: Session, background_tasks: BackgroundTasks, run) -> dict:
    """Ejecuta un cambio que puede nombrar lider en UNA transaccion: si el indice unico salta, nada queda a
    medias (409 LEADER_EXISTS). Tras el commit, aviso al nombrado (nunca rompe la accion)."""
    try:
        result = run()
        db.commit()
    except IntegrityError:
        db.rollback()
        raise AppError(409, "LEADER_EXISTS", "Esa rama ya tiene líder: quítale el liderazgo antes de nombrar otro")
    if result.get("leader_id") and result.get("changed"):
        named = db.get(User, result["leader_id"])
        background_tasks.add_task(notifications.notify_leader_appointed, named.email, named.name, cultural_branches.label_of(db, result["branch"]))
    return result


@router.post("/users/{user_id:int}/make-gestor")
def make_gestor(user_id: int, payload: MakeGestorInput, background_tasks: BackgroundTasks,
                user: Optional[dict] = Depends(get_current_user_for_write), db: Session = Depends(get_db, scope="function")):
    """Ciudadano -> gestor participante de la rama (leader: y lider, como promote)."""
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    branch = cultural_branches.require_branch(db, payload.branch)
    if payload.leader:
        return _leader_change(db, background_tasks, lambda: branch_service.promote_to_leader(db, branch, user_id, payload.organization_name, user["id"]))
    result = branch_service.make_participant(db, branch, user_id, payload.organization_name, user["id"])
    db.commit()
    return result


@router.post("/users/{user_id:int}/move")
def move_gestor(user_id: int, payload: MoveBranchInput, background_tasks: BackgroundTasks,
                user: Optional[dict] = Depends(get_current_user_for_write), db: Session = Depends(get_db, scope="function")):
    """Gestor -> otra rama (lead: y lider). Lo suyo en revision vuelve a borrador."""
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    branch = cultural_branches.require_branch(db, payload.branch)
    return _leader_change(db, background_tasks, lambda: branch_service.move_to_branch(db, user_id, branch, payload.lead, user["id"]))


@router.post("/users/{user_id:int}/remove-from-branch")
def remove_from_branch(user_id: int, user: Optional[dict] = Depends(get_current_user_for_write), db: Session = Depends(get_db, scope="function")):
    """Gestor -> ciudadano (sale de su rama). Un lider primero pierde el liderazgo."""
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    branch = users_service.gestor_branch(db, user_id)
    if branch is None:
        users_service.get_user(db, user_id)  # 404 si no existe
        raise AppError(409, "NOT_GESTOR", "Esa persona no es gestor de ninguna rama")
    if branch_service.current_leader_row(db, branch) and branch_service.current_leader_row(db, branch).id == user_id:
        raise AppError(409, "IS_LEADER", f"Es líder de {cultural_branches.label_of(db, branch)}: primero quítale el liderazgo")
    branch_service.remove_participant(db, branch, user_id, user["id"])
    db.commit()
    return {"user_id": user_id, "branch": branch, "role": "CIUDADANO"}


@router.post("/users/{user_id:int}/make-admin")
def make_admin(user_id: int, user: Optional[dict] = Depends(get_current_user_for_write), db: Session = Depends(get_db, scope="function")):
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    result = users_service.make_admin(db, user["id"], user_id)
    db.commit()
    return result


@router.post("/users/{user_id:int}/revoke-admin")
def revoke_admin(user_id: int, user: Optional[dict] = Depends(get_current_user_for_write), db: Session = Depends(get_db, scope="function")):
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    result = users_service.revoke_admin(db, user["id"], user_id)
    db.commit()
    return result


# ---------------------------------------------------------------------------
# Lider de cada rama (solo ADMIN). La gestion de la rama vive en routes/branches.py.
# ---------------------------------------------------------------------------

@router.get("/branches")
def list_branches(user: Optional[dict] = Depends(get_current_user), db: Session = Depends(get_db)):
    """Las 10 ramas con su lider (o null), participantes y solicitudes pendientes."""
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    return branch_service.branches_overview(db)


@router.get("/branch-requests")
def list_branch_requests(status: Literal["PENDING", "ALL"] = "PENDING", user: Optional[dict] = Depends(get_current_user),
                         db: Session = Depends(get_db)):
    """Bandeja: solicitudes de ingreso de todas las ramas (con branch_label y branch_has_leader)."""
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    return branch_service.list_all_requests(db, status)


@router.put("/branches/{branch}/leader")
def put_branch_leader(branch: str, payload: LeaderInput, background_tasks: BackgroundTasks,
                      user: Optional[dict] = Depends(get_current_user_for_write), db: Session = Depends(get_db, scope="function")):
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    result = branch_service.set_leader(db, branch, payload.gestor_id)
    if result["changed"]:
        # Aviso al nombrado (no al reconfirmar a quien ya era lider). Commit antes del aviso.
        db.commit()
        gestor = db.get(User, payload.gestor_id)
        background_tasks.add_task(notifications.notify_leader_appointed, gestor.email, gestor.name,
                                  cultural_branches.label_of(db, result["branch"]))
    return result


@router.post("/branches/{branch}/leader/promote")
def promote_branch_leader(branch: str, payload: PromoteLeaderInput, background_tasks: BackgroundTasks,
                          user: Optional[dict] = Depends(get_current_user_for_write), db: Session = Depends(get_db, scope="function")):
    """Un ciudadano (activo, correo verificado) pasa a gestor y lider de la rama, todo en una transaccion."""
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    branch = branch_service.require_valid_branch(db, branch, active_only=True)
    try:
        result = branch_service.promote_to_leader(db, branch, payload.user_id, payload.organization_name, user["id"])
        db.commit()
    except IntegrityError:
        # Otro lider entro a la vez (indice unico parcial): no queda nada a medias.
        db.rollback()
        raise AppError(409, "LEADER_EXISTS", "Esa rama ya tiene líder: quítale el liderazgo antes de nombrar otro")
    promoted = db.get(User, result["user_id"])
    background_tasks.add_task(notifications.notify_leader_appointed, promoted.email, promoted.name, cultural_branches.label_of(db, branch))
    return result


@router.delete("/branches/{branch}/leader")
def delete_branch_leader(branch: str, user: Optional[dict] = Depends(get_current_user_for_write), db: Session = Depends(get_db, scope="function")):
    require_roles(user, ("ADMIN",), ADMIN_ONLY)
    branch_service.clear_leader(db, branch)
    return {"ok": True}
