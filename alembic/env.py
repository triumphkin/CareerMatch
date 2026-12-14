"""Standard Alembic versioning, one operator-owned migration job at a time."""

from alembic.util import CommandError
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.exc import SQLAlchemyError

from alembic import context
from app.config import settings
from app.db import web_models  # noqa: F401 -- include ALL models for autogenerate
from app.db.models import Base
from scripts.check_db_baseline import (
    SCHEMA_REVISIONS,
    SchemaMismatch,
    check_schema,
    prerequisites,
)

config = context.config


def prevent_unreviewed_drops(ctx, revision, directives):
    """Autogenerate is additive by default; destructive changes need review."""

    def visit(operation):
        if type(operation).__name__.startswith("Drop"):
            raise CommandError(
                "Autogenerate proposed a DROP; inspect metadata and review manually"
            )
        for child in getattr(operation, "ops", ()):
            visit(child)

    for directive in directives:
        visit(directive.upgrade_ops)


def run(connection):
    initial_heads = ()
    schema = connection.scalar(text("SELECT current_schema()"))
    had_version_table = inspect(connection).has_table("alembic_version", schema=schema)

    def validate_stamp(*, ctx, step, heads, run_args):
        if step.is_stamp:
            if (
                had_version_table
                or initial_heads
                or step.up_revision_id != "core_baseline"
            ):
                raise SchemaMismatch(
                    "Stamp is permitted only for an unversioned, verified core_baseline"
                )
            check_schema(connection, "core_baseline", allow_version=True)

    context.configure(
        connection=connection,
        target_metadata=Base.metadata,
        version_table_schema=schema,
        compare_type=True,
        compare_server_default=True,
        process_revision_directives=prevent_unreviewed_drops,
        on_version_apply=validate_stamp,
    )
    with context.begin_transaction():
        prerequisites(connection)
        initial_heads = context.get_context().get_current_heads()
        if had_version_table and not initial_heads:
            raise SchemaMismatch(
                "Empty version table is ambiguous; inspect/repair explicitly"
            )
        if len(initial_heads) > 1:
            raise SchemaMismatch("Multiple database heads require explicit repair")
        if initial_heads:
            if initial_heads[0] not in SCHEMA_REVISIONS:
                raise SchemaMismatch(
                    "Unknown database revision; use matching application code"
                )
            check_schema(connection, initial_heads[0], allow_version=True)
        context.run_migrations()


if context.is_offline_mode():
    raise CommandError(
        "Offline migration/stamp is disabled: real schema preflight is required"
    )
try:
    supplied = config.attributes.get("connection")
    if supplied is not None:
        run(supplied)
    else:
        engine = create_engine(
            settings.DATABASE_URL,
            hide_parameters=True,
            connect_args={"connect_timeout": 5},
        )
        try:
            with engine.begin() as connection:
                run(connection)
        finally:
            engine.dispose()
except SchemaMismatch as error:
    raise CommandError(str(error)) from None
except SQLAlchemyError:
    raise CommandError(
        "Migration database operation failed; check permissions/schema using the documented repair procedure"
    ) from None
