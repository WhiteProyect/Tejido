"""hash del token de sesion

sessions.token pasa a guardar el sha256 (hex) del token, como email_tokens.token_hash: quien lea la base ya no
puede usar las sesiones. Las filas existentes se convierten en el lugar, asi nadie pierde su sesion (el cliente
conserva el token en claro). La columna es VARCHAR sin limite: no cambia.

El filtro deja fuera lo que ya es un sha256: si el codigo nuevo arranca antes que esta migracion, las sesiones que
abra ya vienen convertidas y no se convierten dos veces. Un token en claro (token_urlsafe(32)) mide 43 caracteres.

Revision ID: d7f1a3b5c8e2
Revises: c2e4f6a8b0d1
Create Date: 2026-12-19
"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = 'd7f1a3b5c8e2'
down_revision: Union[str, Sequence[str], None] = 'c2e4f6a8b0d1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("UPDATE sessions SET token = encode(sha256(convert_to(token, 'UTF8')), 'hex') WHERE token !~ '^[0-9a-f]{64}$'")


def downgrade() -> None:
    # El hash no se puede revertir, y el codigo anterior aceptaria el propio hash como token: se cierran todas.
    op.execute("DELETE FROM sessions")
