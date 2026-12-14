"""Shared engine and session factory; each caller owns its own session."""

from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from app.config import settings
from app.db.models import Base

engine = create_engine(
    settings.DATABASE_URL,
    pool_pre_ping=True,
    hide_parameters=True,
    connect_args={"connect_timeout": 5},
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def init_db() -> None:
    """Install vector before creating tables; propagate initialization failures."""
    if settings.WEB_MODE == "production":
        from scripts.check_db_baseline import assert_migration_ready

        with engine.connect() as connection:
            assert_migration_ready(connection)
        return
    with engine.begin() as connection:
        connection.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
    # Explicit local legacy setup only; web tables ALWAYS require migrations.
    Base.metadata.create_all(
        bind=engine,
        tables=[
            table
            for table in Base.metadata.sorted_tables
            if not table.name.startswith("web_")
        ],
    )
