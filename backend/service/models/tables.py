"""
Modelos SQLAlchemy 2.0 del esquema de TEJIDO sobre PostgreSQL (Neon).

Notas de tipos:

  - Los timestamps de auditoria generados por el propio backend con
    `datetime.now(timezone.utc).isoformat()` (created_at, updated_at,
    expires_at, reviewed_at) pasan a `DateTime(timezone=True)` -> TIMESTAMPTZ
    real en Postgres. Se verificaron las 0 anomalias en los datos reales antes
    de este cambio (los 4 campos parsean limpio con `datetime.fromisoformat`).

  - `artist_metrics.metadata` pasa a JSONB.

Fase 6.1 (2026-09-14): las fechas de CONTENIDO ingresadas por usuarios ya NO
son String. Se auditaron los datos reales en Neon antes de tocar el esquema
(el 100% de las filas ya eran NULL o ISO valido -- el riesgo documentado
originalmente era sobre validacion de entrada a futuro, no sobre datos
existentes). Dos tipos segun el campo:

  - `DateTime` (sin timezone -- las fechas de contenido no traen tz) para
    publications.start_date/end_date y opportunities.deadline: mezclan a
    proposito fecha-sola (ISO se interpreta como medianoche) y fecha+hora,
    segun si la publicacion es un evento con horario o una convocatoria con
    plazo. opportunities.deadline copia siempre item.end_date (ver
    backend/service/services/publications.py::_sync_publication_detail), asi
    que debe ser del mismo tipo para que la asignacion directa siga siendo
    valida.
  - `Date` (fecha pura) para artist_timeline.fecha, artist_media.fecha,
    tracks.release_date y artist_metrics.fecha: en los datos reales siempre
    son solo-fecha, nunca fecha+hora.

La validacion de formato ahora vive en los schemas Pydantic
(backend/service/schemas/publications.py y schemas/artists.py) via los tipos
`datetime`/`date` nativos -- un valor no-ISO ya no se guarda nunca, se
rechaza con 400 antes de tocar la base de datos.
"""
from datetime import date, datetime

from sqlalchemy import CheckConstraint, Date, DateTime, Float, ForeignKey, Index, Integer, Numeric, String, Text, UniqueConstraint, func, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

from backend.service.schemas.municipalities import MUNICIPALITY_LABELS
from backend.service.schemas.places import PLACE_COLORS, PLACE_ICONS


class Base(DeclarativeBase):
    pass


class Role(Base):
    __tablename__ = "roles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String, unique=True, nullable=False)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    role_id: Mapped[int] = mapped_column(ForeignKey("roles.id"), nullable=False)
    name: Mapped[str] = mapped_column(String, nullable=False)
    email: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String, nullable=False)
    active: Mapped[bool] = mapped_column(default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    # Foto de perfil (URL o ruta del sitio), la edita el propio usuario (PATCH /api/me).
    avatar_url: Mapped[str | None] = mapped_column(String)
    # Registro de ciudadanos (desde 2026-10): nombre y apellido por separado (`name` se guarda como
    # "Nombre Apellido"), municipio opcional (schemas/municipalities.py) y la aceptacion de los
    # terminos con su version. Las cuentas anteriores tienen estos campos en null.
    first_name: Mapped[str | None] = mapped_column(String)
    last_name: Mapped[str | None] = mapped_column(String)
    municipality: Mapped[str | None] = mapped_column(String)
    # Correo verificado (enlace del correo, invitacion aceptada o restablecer contrasena). Null =
    # sin verificar: services/email_tokens.py y api/deps.py::require_verified.
    email_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    terms_accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    terms_version: Mapped[str | None] = mapped_column(String)

    role: Mapped["Role"] = relationship()


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    type: Mapped[str] = mapped_column(String, nullable=False)
    color: Mapped[str] = mapped_column(String, nullable=False)
    active: Mapped[bool] = mapped_column(default=True, nullable=False)


class Organization(Base):
    __tablename__ = "organizations"
    __table_args__ = (
        # Un lider por rama, forzado por la base (indice unico parcial).
        Index("uq_organizations_branch_leader", "branch", unique=True, postgresql_where=text("is_leader")),
        CheckConstraint("is_leader = false OR branch IS NOT NULL", name="ck_organizations_leader_has_branch"),
        # Slug del perfil publico (#gestor/<slug>), unico sin distinguir mayusculas.
        Index("uq_organizations_slug_lower", func.lower(text("slug")), unique=True),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    name: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    contact: Mapped[str | None] = mapped_column(String)
    active: Mapped[bool] = mapped_column(default=True, nullable=False)
    # Rama cultural del gestor (valores en backend/service/schemas/cultural_categories.py).
    # Nullable: la organizacion sembrada "Colectivo Rio Vivo" no tiene el dato y no se inventa.
    branch: Mapped[str | None] = mapped_column(String)
    # Foto publica del gestor (URL o ruta del sitio). Nullable: hoy ningun gestor tiene.
    photo_url: Mapped[str | None] = mapped_column(String)
    # Lider de su rama (no es un rol: lo nombra el admin). Modera lo que publican los
    # participantes de la rama y aprueba sus solicitudes de ingreso (services/branches.py).
    is_leader: Mapped[bool] = mapped_column(default=False, server_default=text("false"), nullable=False)

    # Perfil publico (#gestor/<slug>, services/org_profiles.py). El slug se asigna al crear la
    # organizacion (ensure_slug) y no cambia si cambia el nombre. contact sigue siendo PRIVADO.
    slug: Mapped[str] = mapped_column(String, nullable=False)
    tagline: Mapped[str | None] = mapped_column(String)
    cover_url: Mapped[str | None] = mapped_column(String)
    founded_year: Mapped[int | None] = mapped_column(Integer)
    municipality: Mapped[str | None] = mapped_column(String)
    has_venue: Mapped[bool] = mapped_column(default=False, server_default=text("false"), nullable=False)
    address: Mapped[str | None] = mapped_column(String)
    opening_hours: Mapped[str | None] = mapped_column(String)
    map_url: Mapped[str | None] = mapped_column(String)
    whatsapp: Mapped[str | None] = mapped_column(String)
    public_email: Mapped[str | None] = mapped_column(String)
    website: Mapped[str | None] = mapped_column(String)
    # Privacidad por defecto: cada dato de contacto solo se muestra si el gestor lo activa.
    show_whatsapp: Mapped[bool] = mapped_column(default=False, server_default=text("false"), nullable=False)
    show_public_email: Mapped[bool] = mapped_column(default=False, server_default=text("false"), nullable=False)
    show_website: Mapped[bool] = mapped_column(default=False, server_default=text("false"), nullable=False)
    seeking_text: Mapped[str | None] = mapped_column(String)  # solo lideres
    achievements: Mapped[str | None] = mapped_column(Text)  # una por linea
    # Solo lo cambia el admin: oculta el perfil publico (404) sin desactivar la cuenta.
    profile_hidden: Mapped[bool] = mapped_column(default=False, server_default=text("false"), nullable=False)


class InviteToken(Base):
    """Invitacion para que un usuario creado por un admin defina su propia contrasena.

    Un usuario puede tener varios tokens historicos; al crear uno nuevo se borran los
    anteriores no usados (ver services/invites.py::create_invite)."""
    __tablename__ = "invite_tokens"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    token: Mapped[str] = mapped_column(String, unique=True, index=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


def _municipality_check(table: str) -> CheckConstraint:
    allowed = ", ".join(f"'{slug}'" for slug in MUNICIPALITY_LABELS)
    return CheckConstraint(f"municipality IS NULL OR municipality IN ({allowed})", name=f"ck_{table}_municipality")


class Publication(Base):
    __tablename__ = "publications"
    __table_args__ = (
        # Cubre el filtro mas comun de la app: listar publicaciones publicadas
        # y no borradas (list_publications, admin/stats, artist profile).
        Index("ix_publications_status_deleted", "status", "deleted"),
        _municipality_check("publications"),
        # Punto exacto: las dos coordenadas juntas (o ninguna) y en rango.
        CheckConstraint("(latitude IS NULL AND longitude IS NULL) OR (latitude IS NOT NULL AND longitude IS NOT NULL AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180)", name="ck_publications_point"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    category_id: Mapped[int] = mapped_column(ForeignKey("categories.id"), nullable=False, index=True)
    kind: Mapped[str] = mapped_column(String, nullable=False)
    title: Mapped[str] = mapped_column(String, nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    image: Mapped[str | None] = mapped_column(String)
    location: Mapped[str | None] = mapped_column(String)
    start_date: Mapped[datetime | None] = mapped_column(DateTime)
    end_date: Mapped[datetime | None] = mapped_column(DateTime)
    link: Mapped[str | None] = mapped_column(String)
    featured: Mapped[bool] = mapped_column(default=False, nullable=False)
    status: Mapped[str] = mapped_column(String, default="DRAFT", nullable=False)
    moderation_note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    deleted: Mapped[bool] = mapped_column(default=False, nullable=False)
    # Categoria cultural (schemas/cultural_categories.py). Va en la publicacion, no se hereda
    # del autor. Nullable: no toda publicacion tiene una.
    cultural_category: Mapped[str | None] = mapped_column(String)
    # Municipio (schemas/municipalities.py). Obligatorio al crear y editar (la API lo exige);
    # nullable en la base mientras se rellenan las existentes (scripts/backfill_municipality.py).
    municipality: Mapped[str | None] = mapped_column(String, index=True)
    # Eslogan (hasta 100 caracteres) y etiquetas (hasta 3 de 24): opcionales; hoy solo los muestra el
    # carrusel del inicio. Se validan en services/publications.py.
    tagline: Mapped[str | None] = mapped_column(String(100))
    tags: Mapped[list] = mapped_column(JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb"))
    # Fecha habitual de un EVENTO que se repite ("Cada 20 de julio"), hasta 80 caracteres. Opcional; en
    # otros tipos se guarda NULL. Lo usa la Agenda (services/agenda.py) para el bloque de tradiciones.
    tradition_text: Mapped[str | None] = mapped_column(String(80))
    # Punto exacto en el mapa (Mapa vivo). Obligatorio para EVENTO y LUGAR al crear y editar (la API lo
    # exige, dentro del Bajo Cauca); en los demas tipos queda NULL. Las filas antiguas se completan al editarlas.
    latitude: Mapped[float | None] = mapped_column(Numeric(9, 6))
    longitude: Mapped[float | None] = mapped_column(Numeric(9, 6))

    category: Mapped["Category"] = relationship()
    author: Mapped["User"] = relationship()


class Event(Base):
    __tablename__ = "events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    publication_id: Mapped[int] = mapped_column(
        ForeignKey("publications.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    venue: Mapped[str | None] = mapped_column(String)
    capacity: Mapped[int | None] = mapped_column(Integer)


class OpportunityType(Base):
    """Tipos de oportunidad (Convocatoria, Taller...), administrables por el ADMIN. El slug nace de la
    etiqueta y no cambia al renombrar; un tipo en uso no se borra: se desactiva."""
    __tablename__ = "opportunity_types"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    __table_args__ = (CheckConstraint("color IN ('ocre', 'menta', 'morado', 'amarillo', 'crema')", name="ck_opportunity_types_color"),)

    slug: Mapped[str] = mapped_column(String(60), unique=True, nullable=False)
    label: Mapped[str] = mapped_column(String(60), nullable=False)
    # Color de la banda y la pildora del tipo (paleta cerrada: services/opportunity_types.py::PALETTE).
    color: Mapped[str] = mapped_column(String(12), nullable=False, default="ocre", server_default=text("'ocre'"))
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default=text("0"))
    active: Mapped[bool] = mapped_column(nullable=False, default=True, server_default=text("true"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class Opportunity(Base):
    """Detalle de una publicacion OPORTUNIDAD (una fila por publicacion; se actualiza, no se recrea)."""
    __tablename__ = "opportunities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    publication_id: Mapped[int] = mapped_column(
        ForeignKey("publications.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    # Legado: lo reemplaza `organizer` (la migracion f3c1a9e7b5d2 copio su valor). Ya no se escribe.
    organization_name: Mapped[str | None] = mapped_column(String)
    deadline: Mapped[datetime | None] = mapped_column(DateTime)
    type_id: Mapped[int | None] = mapped_column(ForeignKey("opportunity_types.id", ondelete="RESTRICT"), index=True)
    organizer: Mapped[str | None] = mapped_column(String(120))  # quien convoca
    requirements: Mapped[list] = mapped_column(JSONB, nullable=False, default=list, server_default=text("'[]'::jsonb"))
    prize: Mapped[str | None] = mapped_column(String(120))  # premio o monto
    audience: Mapped[str | None] = mapped_column(String(160))  # a quien va dirigida


def _closed_set(column: str, values) -> str:
    return f"{column} IN ({', '.join(repr(value) for value in values)})"


class PlaceCategory(Base):
    """Categorias de lugar (Restaurantes, Hoteles, Miradores...), administrables por el ADMIN. El slug nace
    de la etiqueta y no cambia al renombrar; icono y color de conjuntos cerrados (schemas/places.py). Una
    en uso no se borra: se desactiva (deja de ofrecerse, los lugares que la tienen la conservan)."""
    __tablename__ = "place_categories"
    __table_args__ = (
        CheckConstraint(_closed_set("icon", PLACE_ICONS), name="ck_place_categories_icon"),
        CheckConstraint(_closed_set("color", PLACE_COLORS), name="ck_place_categories_color"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    slug: Mapped[str] = mapped_column(String(60), unique=True, nullable=False)
    label: Mapped[str] = mapped_column(String(60), nullable=False)
    icon: Mapped[str] = mapped_column(String(20), nullable=False)
    color: Mapped[str] = mapped_column(String(12), nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default=text("0"))
    active: Mapped[bool] = mapped_column(nullable=False, default=True, server_default=text("true"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class Place(Base):
    """Detalle de una publicacion LUGAR (una fila por publicacion; se actualiza, no se recrea). La
    direccion es publications.location y el punto, publications.latitude/longitude."""
    __tablename__ = "places"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    publication_id: Mapped[int] = mapped_column(
        ForeignKey("publications.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    # NULL solo en los lugares antiguos sin completar: la API la exige al crear y editar.
    place_category_id: Mapped[int | None] = mapped_column(ForeignKey("place_categories.id", ondelete="RESTRICT"), index=True)
    phone: Mapped[str | None] = mapped_column(String(30))
    whatsapp: Mapped[str | None] = mapped_column(String(30))  # solo digitos, con indicativo (57...)
    opening_hours: Mapped[str | None] = mapped_column(String(200))
    website: Mapped[str | None] = mapped_column(String(200))


class OpportunityReminder(Base):
    """Avisos de cierre ya enviados (services/opportunity_reminders.py): uno por usuario, oportunidad y
    anticipacion, para no repetirlos."""
    __tablename__ = "opportunity_reminders"
    __table_args__ = (UniqueConstraint("user_id", "publication_id", "days_before", name="uq_opportunity_reminder"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    publication_id: Mapped[int] = mapped_column(ForeignKey("publications.id", ondelete="CASCADE"), nullable=False)
    days_before: Mapped[int] = mapped_column(Integer, nullable=False)
    sent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class Favorite(Base):
    __tablename__ = "favorites"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    publication_id: Mapped[int] = mapped_column(
        ForeignKey("publications.id", ondelete="CASCADE"), primary_key=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class Report(Base):
    __tablename__ = "reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    publication_id: Mapped[int] = mapped_column(ForeignKey("publications.id"), nullable=False)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String, default="OPEN", nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    # Lo llena el admin al atender el reporte (bandeja del AdminDashboard).
    resolution_note: Mapped[str | None] = mapped_column(Text)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Suggestion(Base):
    __tablename__ = "suggestions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    message: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String, default="NEW", nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class PublicationImage(Base):
    __tablename__ = "publication_images"
    __table_args__ = (UniqueConstraint("publication_id", "position"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    publication_id: Mapped[int] = mapped_column(
        ForeignKey("publications.id", ondelete="CASCADE"), nullable=False
    )
    url: Mapped[str] = mapped_column(String, nullable=False)
    alt_text: Mapped[str] = mapped_column(String, default="", nullable=False)
    caption: Mapped[str | None] = mapped_column(String)
    position: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class AdminPreference(Base):
    """Preferencias de cada admin. pulso: lista ORDENADA de ids de tarjetas visibles del Pulso del
    dashboard (catalogo en services/admin_pulso.py). Sin fila: el Pulso por defecto."""
    __tablename__ = "admin_preferences"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    pulso: Mapped[list] = mapped_column(JSONB, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class MunicipalityImage(Base):
    """Imagenes de cada municipio que sube el admin (Cloudinary, tejido/municipios): card_url (tarjeta del hub
    #municipios, apaisada) y cover_url (portada de #municipio/<slug>). Sin fila o con el campo vacio, el
    frontend usa un color solido."""
    __tablename__ = "municipality_images"
    __table_args__ = (
        CheckConstraint(f"slug IN ({', '.join(repr(s) for s in MUNICIPALITY_LABELS)})", name="ck_municipality_images_slug"),
    )

    slug: Mapped[str] = mapped_column(String(20), primary_key=True)
    card_url: Mapped[str | None] = mapped_column(String)
    cover_url: Mapped[str | None] = mapped_column(String)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class HomeCarouselPick(Base):
    """Eleccion del admin para el carrusel del inicio (services/home_carousel.py). Cada fila apunta a UNA
    publicacion, UN talento o UN artista (FK con CASCADE: borrar el elemento borra la eleccion). La lista es
    "Artistas" si hay artist_id y "Contenido" si no; position ordena dentro de su lista. La vigencia se
    calcula al leer: una eleccion que deja de valer se salta en el publico, pero no se borra."""
    __tablename__ = "home_carousel_picks"
    __table_args__ = (
        CheckConstraint("num_nonnulls(publication_id, talent_id, artist_id) = 1", name="ck_home_carousel_picks_one_item"),
        Index("uq_home_carousel_picks_publication", "publication_id", unique=True, postgresql_where=text("publication_id IS NOT NULL")),
        Index("uq_home_carousel_picks_talent", "talent_id", unique=True, postgresql_where=text("talent_id IS NOT NULL")),
        Index("uq_home_carousel_picks_artist", "artist_id", unique=True, postgresql_where=text("artist_id IS NOT NULL")),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    publication_id: Mapped[int | None] = mapped_column(ForeignKey("publications.id", ondelete="CASCADE"))
    talent_id: Mapped[int | None] = mapped_column(ForeignKey("talent_profiles.id", ondelete="CASCADE"))
    artist_id: Mapped[int | None] = mapped_column(ForeignKey("artists.id", ondelete="CASCADE"))
    position: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class HomeCarouselSettings(Base):
    """Cantidades del carrusel del inicio (una sola fila, id = 1). Sin fila: 10 / 3 / 3."""
    __tablename__ = "home_carousel_settings"
    __table_args__ = (
        CheckConstraint("id = 1", name="ck_home_carousel_settings_single_row"),
        CheckConstraint("content_limit BETWEEN 0 AND 12", name="ck_home_carousel_settings_content"),
        CheckConstraint("moneystack_limit BETWEEN 0 AND 6", name="ck_home_carousel_settings_moneystack"),
        CheckConstraint("tejido_limit BETWEEN 0 AND 6", name="ck_home_carousel_settings_tejido"),
        CheckConstraint("content_limit + moneystack_limit + tejido_limit > 0", name="ck_home_carousel_settings_total"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False, default=1)
    content_limit: Mapped[int] = mapped_column(Integer, nullable=False, default=10, server_default=text("10"))
    moneystack_limit: Mapped[int] = mapped_column(Integer, nullable=False, default=3, server_default=text("3"))
    tejido_limit: Mapped[int] = mapped_column(Integer, nullable=False, default=3, server_default=text("3"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class Session_(Base):
    __tablename__ = "sessions"

    token: Mapped[str] = mapped_column(String, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class Collaborator(Base):
    __tablename__ = "collaborators"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    code: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    points: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    level: Mapped[str] = mapped_column(String, default="INICIADO", nullable=False)
    active: Mapped[bool] = mapped_column(default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class CollaboratorActivity(Base):
    __tablename__ = "collaborator_activities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    collaborator_id: Mapped[int] = mapped_column(
        ForeignKey("collaborators.id", ondelete="CASCADE"), nullable=False, index=True
    )
    type: Mapped[str] = mapped_column(String, nullable=False)
    points: Mapped[int] = mapped_column(Integer, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    evidence_url: Mapped[str | None] = mapped_column(String)
    publication_id: Mapped[int | None] = mapped_column(
        ForeignKey("publications.id", ondelete="SET NULL")
    )
    status: Mapped[str] = mapped_column(String, default="APPROVED", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class Reward(Base):
    __tablename__ = "rewards"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    # UNIQUE: el seed hace ON CONFLICT DO NOTHING y necesita algo contra que chocar
    # para no duplicar recompensas en cada arranque.
    name: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    points_cost: Mapped[int] = mapped_column(Integer, nullable=False)
    category: Mapped[str] = mapped_column(String, nullable=False)
    image: Mapped[str | None] = mapped_column(String)
    stock: Mapped[int] = mapped_column(Integer, default=-1, nullable=False)
    active: Mapped[bool] = mapped_column(default=True, nullable=False)


class RewardRedemption(Base):
    __tablename__ = "reward_redemptions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    collaborator_id: Mapped[int] = mapped_column(ForeignKey("collaborators.id"), nullable=False, index=True)
    reward_id: Mapped[int] = mapped_column(ForeignKey("rewards.id"), nullable=False)
    points_cost: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String, default="PENDING", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class ActivityType(Base):
    __tablename__ = "activity_types"

    type: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String, nullable=False)
    default_points: Mapped[int] = mapped_column(Integer, nullable=False)
    requires_evidence: Mapped[bool] = mapped_column(default=False, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)


class Artist(Base):
    __tablename__ = "artists"
    __table_args__ = (
        # Slug unico sin distinguir mayusculas (la URL publica /artistas/<slug> lo resuelve con lower()).
        # Indice funcional: autogenerate no lo detecta, la migracion lo escribe a mano.
        Index("uq_artists_slug_lower", func.lower(text("slug")), unique=True),
        _municipality_check("artists"),
        CheckConstraint("status IN ('PUBLISHED', 'REVIEW', 'REJECTED')", name="ck_artists_status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    name: Mapped[str] = mapped_column(String, nullable=False)
    stage_name: Mapped[str] = mapped_column(String, nullable=False)
    slug: Mapped[str | None] = mapped_column(String)
    real_name: Mapped[str | None] = mapped_column(String)
    bio: Mapped[str | None] = mapped_column(Text)
    image: Mapped[str | None] = mapped_column(String)
    hero_image: Mapped[str | None] = mapped_column(String)
    genre: Mapped[str | None] = mapped_column(String)
    city: Mapped[str | None] = mapped_column(String, default="Caucasia")
    region: Mapped[str | None] = mapped_column(String, default="Bajo Cauca, Antioquia")
    spotify_url: Mapped[str | None] = mapped_column(String)
    youtube_url: Mapped[str | None] = mapped_column(String)
    instagram_url: Mapped[str | None] = mapped_column(String)
    tiktok_url: Mapped[str | None] = mapped_column(String)
    featured: Mapped[bool] = mapped_column(default=False, nullable=False)
    active: Mapped[bool] = mapped_column(default=True, nullable=False, index=True)
    # Municipio, como en las publicaciones (obligatorio en la API, nullable mientras se rellena).
    # city queda como texto libre, sin tocar.
    municipality: Mapped[str | None] = mapped_column(String, index=True)
    # Sello: Moneystack (true) o TEJIDO (false). Decide donde se muestra (#moneystack o #artistas, rama
    # Musica y municipio). El admin lo elige al crear; lo que crea el lider de Musica es siempre TEJIDO.
    moneystack: Mapped[bool] = mapped_column(default=True, server_default=text("true"), nullable=False)
    # Revision: lo que crea el lider de la rama Musica llega en REVIEW y lo aprueba (PUBLISHED) o rechaza
    # (REJECTED, con review_note) el admin. Lo publico solo ve active y PUBLISHED.
    status: Mapped[str] = mapped_column(String(12), nullable=False, default="PUBLISHED", server_default=text("'PUBLISHED'"))
    review_note: Mapped[str | None] = mapped_column(Text)
    # Quien lo cargo (admin o lider); user_id sigue siendo el dueno que lo gestiona.
    created_by_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Track(Base):
    __tablename__ = "tracks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    artist_id: Mapped[int] = mapped_column(ForeignKey("artists.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    slug: Mapped[str | None] = mapped_column(String)
    album: Mapped[str | None] = mapped_column(String)
    genre: Mapped[str | None] = mapped_column(String)
    duration: Mapped[str | None] = mapped_column(String)
    cover_image: Mapped[str | None] = mapped_column(String)
    description: Mapped[str | None] = mapped_column(Text)
    spotify_url: Mapped[str | None] = mapped_column(String)
    youtube_url: Mapped[str | None] = mapped_column(String)
    apple_music_url: Mapped[str | None] = mapped_column(String)
    amazon_music_url: Mapped[str | None] = mapped_column(String)
    release_date: Mapped[date | None] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String, default="published", nullable=False)
    featured: Mapped[bool] = mapped_column(default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class ArtistTimeline(Base):
    __tablename__ = "artist_timeline"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    artist_id: Mapped[int] = mapped_column(ForeignKey("artists.id", ondelete="CASCADE"), nullable=False, index=True)
    titulo: Mapped[str] = mapped_column(String, nullable=False)
    descripcion: Mapped[str | None] = mapped_column(Text)
    fecha: Mapped[date | None] = mapped_column(Date)
    imagen_url: Mapped[str | None] = mapped_column(String)
    video_url: Mapped[str | None] = mapped_column(String)
    orden: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class ArtistMedia(Base):
    __tablename__ = "artist_media"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    artist_id: Mapped[int] = mapped_column(ForeignKey("artists.id", ondelete="CASCADE"), nullable=False, index=True)
    tipo: Mapped[str] = mapped_column(String, default="image", nullable=False)
    url: Mapped[str] = mapped_column(String, nullable=False)
    titulo: Mapped[str | None] = mapped_column(String)
    descripcion: Mapped[str | None] = mapped_column(Text)
    fecha: Mapped[date | None] = mapped_column(Date)
    orden: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    destacado: Mapped[bool] = mapped_column(default=False, nullable=False)


class ArtistSocialLink(Base):
    __tablename__ = "artist_social_links"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    artist_id: Mapped[int] = mapped_column(ForeignKey("artists.id", ondelete="CASCADE"), nullable=False, index=True)
    platform: Mapped[str] = mapped_column(String, nullable=False)
    url: Mapped[str] = mapped_column(String, nullable=False)
    username: Mapped[str | None] = mapped_column(String)
    icon: Mapped[str | None] = mapped_column(String)
    orden: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class ArtistConnection(Base):
    __tablename__ = "artist_connections"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    artist_id: Mapped[int] = mapped_column(ForeignKey("artists.id", ondelete="CASCADE"), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String, nullable=False)
    entity_id: Mapped[int | None] = mapped_column(Integer)
    titulo: Mapped[str] = mapped_column(String, nullable=False)
    descripcion: Mapped[str | None] = mapped_column(Text)
    imagen_url: Mapped[str | None] = mapped_column(String)
    url: Mapped[str | None] = mapped_column(String)
    orden: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class ArtistMetric(Base):
    __tablename__ = "artist_metrics"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    artist_id: Mapped[int] = mapped_column(ForeignKey("artists.id", ondelete="CASCADE"), nullable=False, index=True)
    tipo: Mapped[str] = mapped_column(String, nullable=False)
    valor: Mapped[float] = mapped_column(Float, default=0, nullable=False)
    fecha: Mapped[date] = mapped_column(Date, nullable=False)
    metadata_: Mapped[dict | list | str | float | int | bool | None] = mapped_column("metadata", JSONB)


class CulturalBranch(Base):
    """Rama de cultura (lo que el publico llama "categoria"): services/cultural_branches.py. key es la que
    guardan organizations.branch, publications.cultural_category, branch_join_requests.branch y
    talent_profiles.category; key y slug no cambian nunca. image_url: portada (sin ella, la estatica)."""
    __tablename__ = "cultural_branches"
    __table_args__ = (
        CheckConstraint("key ~ '^[A-Z][A-Z0-9_]{0,39}$'", name="ck_cultural_branches_key"),
        Index("uq_cultural_branches_label_lower", func.lower(text("label")), unique=True),
    )

    key: Mapped[str] = mapped_column(String(40), primary_key=True)
    label: Mapped[str] = mapped_column(String, nullable=False)
    slug: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    position: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    active: Mapped[bool] = mapped_column(nullable=False, default=True, server_default=text("true"))
    protected: Mapped[bool] = mapped_column(nullable=False, default=False, server_default=text("false"))
    image_url: Mapped[str | None] = mapped_column(String)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())


class CulturalCategoryCover(Base):
    """SIN USO desde la migracion f6b8d0a2c4e7: las portadas viven en cultural_branches.image_url. La tabla
    se conserva hasta que se decida borrarla en una migracion posterior."""
    __tablename__ = "cultural_category_covers"

    category_key: Mapped[str] = mapped_column(String, primary_key=True)
    image_url: Mapped[str] = mapped_column(String, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class BranchJoinRequest(Base):
    """Solicitud de un ciudadano para participar en una rama cultural. La aprueba o rechaza el
    lider de la rama (o el admin si no hay lider): services/branches.py."""
    __tablename__ = "branch_join_requests"
    __table_args__ = (
        # Una solicitud pendiente por persona.
        Index("uq_branch_join_requests_pending_user", "user_id", unique=True, postgresql_where=text("status = 'PENDING'")),
        Index("ix_branch_join_requests_branch_status", "branch", "status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    branch: Mapped[str] = mapped_column(String, nullable=False)
    message: Mapped[str | None] = mapped_column(Text)
    # PENDING | APPROVED | REJECTED | CANCELLED
    status: Mapped[str] = mapped_column(String, default="PENDING", nullable=False)
    decided_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    decision_note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class OrganizationSocialLink(Base):
    __tablename__ = "organization_social_links"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    organization_id: Mapped[int] = mapped_column(ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    platform: Mapped[str] = mapped_column(String, nullable=False)
    url: Mapped[str] = mapped_column(String, nullable=False)
    label: Mapped[str | None] = mapped_column(String)
    position: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class OrganizationHighlight(Base):
    """Manifestacion cultural del perfil del gestor ("Lo que hacemos")."""
    __tablename__ = "organization_highlights"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    organization_id: Mapped[int] = mapped_column(ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    when_text: Mapped[str | None] = mapped_column(String)
    position: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class OrganizationImage(Base):
    """Foto del perfil: de una manifestacion (highlight_id) o de la galeria general (highlight_id NULL)."""
    __tablename__ = "organization_images"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    organization_id: Mapped[int] = mapped_column(ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    highlight_id: Mapped[int | None] = mapped_column(ForeignKey("organization_highlights.id", ondelete="CASCADE"), index=True)
    url: Mapped[str] = mapped_column(String, nullable=False)
    alt_text: Mapped[str | None] = mapped_column(String)
    caption: Mapped[str | None] = mapped_column(String)
    position: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class TalentProfile(Base):
    """Portafolio de talento contratable (services/talent.py). Lo crean el admin o el lider de la
    rama (category); el ciclo DRAFT -> REVIEW -> PUBLISHED|REJECTED lo cierra solo el admin."""
    __tablename__ = "talent_profiles"
    __table_args__ = (
        Index("uq_talent_profiles_slug_lower", func.lower(text("slug")), unique=True),
        Index("ix_talent_profiles_status_deleted", "status", "deleted"),
        # El sello "verificado" exige el numero del acta que lo respalda.
        CheckConstraint("verified = false OR act_number IS NOT NULL", name="ck_talent_profiles_verified_has_act"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    slug: Mapped[str] = mapped_column(String, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String, nullable=False, index=True)
    origin: Mapped[str] = mapped_column(String, nullable=False, index=True)
    tagline: Mapped[str | None] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text)
    cover_url: Mapped[str | None] = mapped_column(String)
    representative_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), index=True)
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    # DRAFT | REVIEW | REJECTED | PUBLISHED
    status: Mapped[str] = mapped_column(String, default="DRAFT", server_default=text("'DRAFT'"), nullable=False)
    moderation_note: Mapped[str | None] = mapped_column(Text)
    verified: Mapped[bool] = mapped_column(default=False, server_default=text("false"), nullable=False)
    act_number: Mapped[str | None] = mapped_column(String(30))
    act_date: Mapped[date | None] = mapped_column(Date)
    featured: Mapped[bool] = mapped_column(default=False, server_default=text("false"), nullable=False)
    deleted: Mapped[bool] = mapped_column(default=False, server_default=text("false"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class TalentService(Base):
    __tablename__ = "talent_services"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    talent_id: Mapped[int] = mapped_column(ForeignKey("talent_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    position: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    title: Mapped[str] = mapped_column(String(100), nullable=False)
    tag: Mapped[str | None] = mapped_column(String(20))
    description: Mapped[str | None] = mapped_column(String(300))
    price: Mapped[int | None] = mapped_column(Integer)  # pesos colombianos; NULL = a convenir
    price_note: Mapped[str | None] = mapped_column(String(60))


class TalentSpec(Base):
    __tablename__ = "talent_specs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    talent_id: Mapped[int] = mapped_column(ForeignKey("talent_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    position: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    label: Mapped[str] = mapped_column(String(60), nullable=False)
    value: Mapped[str] = mapped_column(String(200), nullable=False)


class TalentAvailability(Base):
    __tablename__ = "talent_availability"
    __table_args__ = (UniqueConstraint("talent_id", "day", name="uq_talent_availability_day"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    talent_id: Mapped[int] = mapped_column(ForeignKey("talent_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    day: Mapped[date] = mapped_column(Date, nullable=False)
    # AVAILABLE | BUSY (un dia sin fila = sin informacion)
    state: Mapped[str] = mapped_column(String, nullable=False)


class TalentMedia(Base):
    __tablename__ = "talent_media"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    talent_id: Mapped[int] = mapped_column(ForeignKey("talent_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    position: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    type: Mapped[str] = mapped_column(String, nullable=False)  # image | video
    url: Mapped[str] = mapped_column(String, nullable=False)
    thumbnail_url: Mapped[str | None] = mapped_column(String)
    title: Mapped[str | None] = mapped_column(String(100))
    caption: Mapped[str | None] = mapped_column(String(150))


class TalentMilestone(Base):
    __tablename__ = "talent_milestones"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    talent_id: Mapped[int] = mapped_column(ForeignKey("talent_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    position: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str | None] = mapped_column(String(400))


class TalentEndorsement(Base):
    """Reconocimiento o testimonio. Solo lo cargan el equipo o el lider (no hay reseñas publicas)."""
    __tablename__ = "talent_endorsements"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    talent_id: Mapped[int] = mapped_column(ForeignKey("talent_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    position: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    kind: Mapped[str] = mapped_column(String, nullable=False)  # RECOGNITION | TESTIMONIAL
    title: Mapped[str] = mapped_column(String(100), nullable=False)
    text: Mapped[str | None] = mapped_column(String(400))
    rating: Mapped[int | None] = mapped_column(Integer)  # 1..5, solo TESTIMONIAL


class TalentVenue(Base):
    """"Donde se ha presentado": lugar y, si se sabe, su municipio (schemas/municipalities.py)."""
    __tablename__ = "talent_venues"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    talent_id: Mapped[int] = mapped_column(ForeignKey("talent_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    position: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    municipality: Mapped[str | None] = mapped_column(String)


class TalentFavorite(Base):
    """Talento guardado por un ciudadano (solo el CIUDADANO guarda)."""
    __tablename__ = "talent_favorites"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    talent_id: Mapped[int] = mapped_column(ForeignKey("talent_profiles.id", ondelete="CASCADE"), primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class EmailToken(Base):
    """Enlace de un solo uso enviado por correo: VERIFY (verificar el correo, 48 h) o RESET
    (restablecer la contrasena, 1 h). Solo se guarda el sha256 del token: el token en claro
    viaja unicamente en el correo (services/email_tokens.py)."""
    __tablename__ = "email_tokens"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    purpose: Mapped[str] = mapped_column(String, nullable=False)  # VERIFY | RESET
    token_hash: Mapped[str] = mapped_column(String, nullable=False, unique=True, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
