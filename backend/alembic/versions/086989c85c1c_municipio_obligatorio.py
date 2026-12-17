"""municipio obligatorio

publications.municipality y artists.municipality pasan a NOT NULL: todas las filas ya tienen municipio
(relleno terminado el 2026-12-06). El CHECK de los 6 slugs (ck_<tabla>_municipality) no cambia.

Revision ID: 086989c85c1c
Revises: b1e5f7a9c2d4
Create Date: 2026-12-06
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '086989c85c1c'
down_revision: Union[str, Sequence[str], None] = 'b1e5f7a9c2d4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLES = ('publications', 'artists')


def upgrade() -> None:
    for table in TABLES:
        op.alter_column(table, 'municipality', existing_type=sa.String(), nullable=False)


def downgrade() -> None:
    for table in TABLES:
        op.alter_column(table, 'municipality', existing_type=sa.String(), nullable=True)
