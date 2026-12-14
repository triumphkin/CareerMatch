"""F05: real disposable PostgreSQL DDL; no SQLite/mock migration fallback."""

from io import StringIO
from pathlib import Path
from shutil import copytree
from uuid import uuid4

import pytest
from alembic.config import Config
from alembic.operations import Operations
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from alembic.util import CommandError
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from alembic import command
from app.config import settings
from app.db.models import Base, CandidateProfileORM, PreferenceORM
from scripts import check_db_baseline as checker

ROOT = Path(__file__).resolve().parents[1]


def migrate(engine, action="upgrade", target="head", script=None):
    config = Config(str(ROOT / "alembic.ini"))
    if script:
        config.set_main_option("script_location", str(script))
    with engine.begin() as connection:
        config.attributes["connection"] = connection
        getattr(command, action)(config, target)


@pytest.fixture
def postgres_db():
    name = "cm_f05_test_" + uuid4().hex
    admin = create_engine(
        settings.DATABASE_URL,
        isolation_level="AUTOCOMMIT",
        hide_parameters=True,
        connect_args={"connect_timeout": 3},
    )
    created = False
    test_engine = None
    try:
        try:
            with admin.connect() as connection:
                connection.execute(text(f'CREATE DATABASE "{name}" TEMPLATE template0'))
                created = True
            test_engine = create_engine(
                admin.url.set(database=name), hide_parameters=True
            )
            with test_engine.begin() as connection:
                connection.execute(text("CREATE EXTENSION vector"))
        except SQLAlchemyError:
            pytest.fail(
                "BLOCKED: real PostgreSQL 16, CREATE DATABASE and pgvector permissions required",
                pytrace=False,
            )
        yield test_engine
    finally:
        if test_engine is not None:
            test_engine.dispose()
        if created:
            with admin.connect() as connection:
                connection.execute(text(f'DROP DATABASE "{name}" WITH (FORCE)'))
        admin.dispose()


def test_frozen_revision_sql_and_guard_normalization(monkeypatch):
    scripts = ScriptDirectory.from_config(Config(str(ROOT / "alembic.ini")))
    assert scripts.get_heads() == ["web_execution_v1"]
    output = StringIO()
    monkeypatch.setattr(
        checker, "check_empty", lambda _: None
    )  # SQL syntax only, NOT a DDL gate.
    with Operations.context(
        MigrationContext.configure(
            dialect_name="postgresql", opts={"as_sql": True, "output_buffer": output}
        )
    ):
        for rev in checker.SCHEMA_REVISIONS:
            scripts.get_revision(rev).module.upgrade()
    sql = output.getvalue()
    assert sql.count("CREATE TABLE") == 18 and "VECTOR(768)" in sql
    assert "WHERE is_active = true" in sql and "FOREIGN KEY" in sql
    assert checker.expression("source_type IN ('a', 'b')") == checker.expression(
        "((source_type)::text = ANY ((ARRAY['a'::character varying, 'b'::character varying])::text[]))"
    )
    assert checker.expression("a OR (b AND c)") != checker.expression("(a OR b) AND c")


def test_web_session_deletion_check_matches_postgresql_reflection():
    expected = checker.SCHEMA_MANIFEST["web_sessions"]["checks"][
        "ck_web_session_deleted"
    ]
    reflected = "deleted_at IS NULL OR revoked_at IS NOT NULL AND work_drained = true"
    different = "(deleted_at IS NULL OR revoked_at IS NOT NULL) AND work_drained = true"
    assert checker.expression(expected) == checker.expression(reflected)
    assert checker.expression(expected) != checker.expression(different)


@pytest.mark.parametrize("legacy", [False, True])
def test_postgresql_bootstrap_adoption_and_delta(postgres_db, tmp_path, legacy):
    if legacy:
        Base.metadata.create_all(
            postgres_db,
            tables=[
                t for t in Base.metadata.sorted_tables if not t.name.startswith("web_")
            ],
        )
        with Session(postgres_db) as db:
            db.add(
                CandidateProfileORM(
                    id="sentinel", name="Preserve", raw_resume_text="private"
                )
            )
            db.flush()
            db.add(
                PreferenceORM(
                    id="pref",
                    profile_id="sentinel",
                    version=1,
                    hard_constraints={},
                    soft_preferences={},
                )
            )
            db.commit()
        with postgres_db.connect() as c:
            assert len(checker.check_schema(c)) == 8
        with pytest.raises(CommandError, match="Stamp is permitted"):
            migrate(postgres_db, "stamp", "head")
        migrate(postgres_db, "stamp", "core_baseline")
        assert "web_sessions" not in inspect(postgres_db).get_table_names()
    migrate(postgres_db, target="web_sessions_v1")
    assert "web_run_snapshots" not in inspect(postgres_db).get_table_names()
    migrate(postgres_db, target="web_evidence_v1")
    assert "web_search_tasks" not in inspect(postgres_db).get_table_names()
    migrate(postgres_db, target="web_tasks_v1")
    assert "web_quotas" not in inspect(postgres_db).get_table_names()
    migrate(postgres_db)
    migrate(postgres_db)  # No-op, not a duplicate CREATE.
    with postgres_db.connect() as c:
        checker.assert_migration_ready(c)
        if legacy:
            assert (
                c.scalar(
                    text(
                        "SELECT raw_resume_text FROM candidate_profiles WHERE id='sentinel'"
                    )
                )
                == "private"
            )
            assert (
                c.scalar(text("SELECT profile_id FROM preferences WHERE id='pref'"))
                == "sentinel"
            )
    script = tmp_path / "alembic"
    copytree(ROOT / "alembic", script)
    (script / "versions" / "next_test.py").write_text(
        "from alembic import op\nimport sqlalchemy as sa\nrevision='next_test'\ndown_revision='web_execution_v1'\ndef upgrade():\n    op.create_table('web_test_delta', sa.Column('id', sa.Integer(), primary_key=True))\n"
    )
    migrate(postgres_db, script=script)
    assert "web_test_delta" in inspect(postgres_db).get_table_names()


@pytest.mark.parametrize(
    "drift",
    [
        "column",
        "index",
        "extension",
        "stamped_head",
        "partial",
        "default",
        "constraint",
    ],
)
def test_postgresql_drift_fails_closed(postgres_db, drift):
    if drift == "extension":
        with postgres_db.begin() as c:
            c.execute(text("DROP EXTENSION vector"))
        with pytest.raises(CommandError, match="vector"):
            migrate(postgres_db)
        return
    Base.metadata.create_all(
        postgres_db,
        tables=[
            t for t in Base.metadata.sorted_tables if not t.name.startswith("web_")
        ],
    )
    ddl = {
        "column": "ALTER TABLE candidate_profiles DROP COLUMN name",
        "index": "DROP INDEX ix_preferences_one_active_per_profile",
        "default": "ALTER TABLE candidate_profiles ALTER COLUMN name SET DEFAULT 'bad'",
        "constraint": "ALTER TABLE candidate_profiles DROP CONSTRAINT ck_profiles_version_positive",
        "partial": "CREATE TABLE web_sessions (id text)",
        "stamped_head": "CREATE TABLE alembic_version (version_num varchar(32) PRIMARY KEY)",
    }[drift]
    with postgres_db.begin() as c:
        c.execute(text(ddl))
        if drift == "stamped_head":
            c.execute(text("INSERT INTO alembic_version VALUES ('web_sessions_v1')"))
    with postgres_db.connect() as c, pytest.raises(checker.SchemaMismatch):
        checker.check_schema(c)
    with pytest.raises(CommandError):
        migrate(postgres_db, "stamp", "core_baseline")
