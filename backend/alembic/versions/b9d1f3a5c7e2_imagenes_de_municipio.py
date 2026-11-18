"""imagenes de municipio

Tabla municipality_images: una fila por municipio (slug, uno de los 6) con card_url (tarjeta del hub
#municipios) y cover_url (portada de #municipio/<slug>), las dos opcionales (Cloudinary, tejido/municipios).
Sin fila o con el campo vacio, el frontend usa un color solido. No toca datos existentes.

Revision ID: b9d1f3a5c7e2
Revises: a7c9e1b3d5f8
Create Date: 2026-11-15
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b9d1f3a5c7e2'
down_revision: Union[str, Sequence[str], None] = 'a7c9e1b3d5f8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'municipality_images',
        sa.Column('slug', sa.String(length=20), nullable=False),
        sa.Column('card_url', sa.String(), nullable=True),
        sa.Column('cover_url', sa.String(), nullable=True),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("slug IN ('caucasia', 'caceres', 'taraza', 'nechi', 'elbagre', 'zaragoza')", name='ck_municipality_images_slug'),
        sa.PrimaryKeyConstraint('slug'),
    )


def downgrade() -> None:
    op.drop_table('municipality_images')
