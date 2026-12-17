"""patrocinadores (reconstruida)

Tabla sponsors. Esta revision se aplico en Neon el 2026-11-17 desde un archivo que nunca llego al repo; se
reconstruyo leyendo el esquema real de Neon (columnas, tipos, nulos y secuencia identicos) para reparar la
cadena de Alembic. No tiene modelo en models/tables.py todavia.

Revision ID: b1e5f7a9c2d4
Revises: b9d1f3a5c7e2
Create Date: 2026-11-17
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b1e5f7a9c2d4'
down_revision: Union[str, Sequence[str], None] = 'b9d1f3a5c7e2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'sponsors',
        sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
        sa.Column('name', sa.String(length=120), nullable=False),
        sa.Column('message', sa.String(length=240), nullable=False),
        sa.Column('logo_url', sa.String(length=500), nullable=True),
        sa.Column('link_url', sa.String(length=500), nullable=True),
        sa.Column('active', sa.Boolean(), nullable=False),
        sa.Column('start_date', sa.Date(), nullable=False),
        sa.Column('end_date', sa.Date(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )


def downgrade() -> None:
    op.drop_table('sponsors')
