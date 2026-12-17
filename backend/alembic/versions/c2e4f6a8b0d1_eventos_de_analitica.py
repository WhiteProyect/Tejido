"""eventos de analitica (reconstruida)

Tabla analytics_events: un registro por evento (vista de lugar o de publicacion, clic de WhatsApp, guardar o
quitar de guardados), con el objetivo opcional (target_type + target_id), su origen y la sesion anonima. Esta
revision ya estaba aplicada en Neon (alembic_version = c2e4f6a8b0d1) desde un archivo que nunca llego al repo;
se reconstruyo el 2026-12-16 leyendo el esquema real de Neon (columnas, tipos, nulos, CHECKs, indices y
secuencia identicos) para reparar la cadena de Alembic. No tiene modelo en models/tables.py todavia.

Revision ID: c2e4f6a8b0d1
Revises: 086989c85c1c
Create Date: 2026-12-16
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c2e4f6a8b0d1'
down_revision: Union[str, Sequence[str], None] = '086989c85c1c'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

EVENT_TYPES = ('PLACE_VIEW', 'PUBLICATION_VIEW', 'WHATSAPP_CLICK', 'SERVICE_WHATSAPP_CLICK', 'FAVORITE_ADD', 'FAVORITE_REMOVE')
TARGET_TYPES = ('PLACE', 'PUBLICATION', 'SERVICE', 'ARTIST')


def _in(column: str, values: tuple[str, ...]) -> str:
    return f"{column} IN ({', '.join(repr(value) for value in values)})"


def upgrade() -> None:
    op.create_table(
        'analytics_events',
        sa.Column('id', sa.BigInteger(), autoincrement=True, nullable=False),
        sa.Column('event_type', sa.String(length=40), nullable=False),
        sa.Column('target_type', sa.String(length=30), nullable=True),
        sa.Column('target_id', sa.Integer(), nullable=True),
        sa.Column('source', sa.String(length=60), nullable=True),
        sa.Column('session_id', sa.String(length=40), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.CheckConstraint(_in('event_type', EVENT_TYPES), name='ck_analytics_events_type'),
        sa.CheckConstraint(_in('target_type', TARGET_TYPES), name='ck_analytics_events_target'),
    )
    op.create_index('ix_analytics_events_created_at', 'analytics_events', ['created_at'])
    op.create_index('ix_analytics_events_type_created', 'analytics_events', ['event_type', 'created_at'])
    op.create_index('ix_analytics_events_target_created', 'analytics_events', ['target_type', 'target_id', 'created_at'])


def downgrade() -> None:
    op.drop_index('ix_analytics_events_target_created', table_name='analytics_events')
    op.drop_index('ix_analytics_events_type_created', table_name='analytics_events')
    op.drop_index('ix_analytics_events_created_at', table_name='analytics_events')
    op.drop_table('analytics_events')
