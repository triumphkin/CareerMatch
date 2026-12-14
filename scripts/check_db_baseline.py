"""Read-only, fail-closed comparison against the frozen F05 schema manifest.

No credentials, SQL parameter values, or driver exceptions are printed. This
checker never stamps, repairs or migrates a database. Unknown indexes (including
GIN/HNSW/IVFFlat), triggers, enums and extra tables require an explicit review.
"""

import argparse
import re
import sys
from pathlib import Path

from sqlalchemy import inspect, text
from sqlalchemy.dialects import postgresql
from sqlalchemy.exc import SQLAlchemyError

# Support the documented `uv run python scripts/check_db_baseline.py` entrypoint.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


class SchemaMismatch(RuntimeError):
    pass


SCHEMA_REVISIONS = (
    "core_baseline",
    "web_sessions_v1",
    "web_evidence_v1",
    "web_tasks_v1",
    "web_execution_v1",
)
F06_TABLES = {"web_profile_extractions", "web_run_snapshots"}
F07_TABLES = {"web_mutations", "web_search_tasks", "web_task_events"}
F08_TABLES = {"web_quotas", "web_extractions", "web_worker_state"}


def expression(value):
    """Normalize PG's redundant casts/wrappers, preserving AND/OR grouping."""
    if value is None:
        return None
    value = re.sub(
        r"::(?:character varying|double precision|text|float8|integer|boolean)(?:\[\])?",
        "",
        str(value),
        flags=re.IGNORECASE,
    )
    value = re.sub(
        r"=\s*ANY\s*\(\s*\(?\s*ARRAY\[",
        lambda m: " IN " + "(" * (m[0].count("(") + 1),
        value,
        flags=re.IGNORECASE,
    ).replace("]", ")")
    tokens = re.findall(r"'(?:''|[^'])*'|>=|<=|<>|!=|[\w.]+|[^\s]", value)
    tokens = [t if t.startswith("'") else t.lower() for t in tokens]
    tokens = [t[1:-1] if re.fullmatch(r"'\d+(?:\.\d+)?'", t) else t for t in tokens]

    def simplify(items):
        result, i = [], 0
        while i < len(items):
            if items[i] != "(":
                result.append(items[i])
                i += 1
                continue
            depth, j = 1, i + 1
            while j < len(items) and depth:
                depth += (items[j] == "(") - (items[j] == ")")
                j += 1
            if depth:
                return items  # Unexpected syntax must compare unequal, never guess.
            inner = simplify(items[i + 1 : j - 1])
            if i == 0 and j == len(items) or not any(t in {"and", "or"} for t in inner):
                result.extend(inner)
            else:
                result.extend(["(", *inner, ")"])
            i = j
        return result

    return " ".join(simplify(tokens))


def type_name(value):
    name = value.compile(dialect=postgresql.dialect()).lower()
    return {"float": "double precision"}.get(name, name)


def prerequisites(connection):
    if connection.dialect.name != "postgresql":
        raise SchemaMismatch("PostgreSQL 16 with pgvector is required")
    version = int(connection.scalar(text("SHOW server_version_num")))
    if not 160000 <= version < 170000:
        raise SchemaMismatch("PostgreSQL 16 is required")
    if not connection.scalar(text("SELECT 1 FROM pg_extension WHERE extname='vector'")):
        raise SchemaMismatch(
            "Required vector extension is missing; provision it before migration"
        )


def check_empty(connection):
    prerequisites(connection)
    inspector = inspect(connection)
    schema = connection.scalar(text("SELECT current_schema()"))
    if set(inspector.get_table_names(schema=schema)) - {
        "alembic_version"
    } or inspector.get_view_names(schema=schema):
        raise SchemaMismatch(
            "Schema is not empty; verify legacy baseline before stamping core_baseline"
        )


def check_schema(connection, expected="core_baseline", *, allow_version=False):
    if expected not in SCHEMA_REVISIONS:
        raise SchemaMismatch("Unknown database revision; use matching application code")
    prerequisites(connection)
    inspector = inspect(connection)
    schema = connection.scalar(text("SELECT current_schema()"))
    tables = set(inspector.get_table_names(schema=schema))
    if "alembic_version" in tables and not allow_version:
        raise SchemaMismatch(
            "Already versioned database: do not stamp it back to core_baseline"
        )
    wanted = {
        name: spec
        for name, spec in SCHEMA_MANIFEST.items()
        if expected != "core_baseline" or not name.startswith("web_")
        if expected in {"web_evidence_v1", "web_tasks_v1", "web_execution_v1"}
        or name not in F06_TABLES
        if expected in {"web_tasks_v1", "web_execution_v1"} or name not in F07_TABLES
        if expected == "web_execution_v1" or name not in F08_TABLES
    }
    if tables - {"alembic_version"} != set(wanted):
        raise SchemaMismatch(
            "Table inventory differs from "
            + expected
            + "; inspect and repair explicitly"
        )
    if (
        inspector.get_enums(schema=schema)
        or inspector.get_sequence_names(schema=schema)
        or inspector.get_view_names(schema=schema)
        or inspector.get_materialized_view_names(schema=schema)
    ):
        raise SchemaMismatch("Unexpected enums/sequences/views require schema review")
    triggers = connection.scalar(
        text(
            "SELECT count(*) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=current_schema() AND NOT t.tgisinternal"
        )
    )
    if triggers:
        raise SchemaMismatch("Unexpected triggers require schema review")
    unsafe = connection.scalar(
        text(
            "SELECT count(*) FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE n.nspname=current_schema() AND (NOT c.convalidated OR c.condeferrable OR c.condeferred)"
        )
    )
    unsafe += connection.scalar(
        text(
            "SELECT count(*) FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=current_schema() AND (NOT i.indisvalid OR NOT i.indisready)"
        )
    )
    if unsafe:
        raise SchemaMismatch("Invalid/deferred constraints or indexes require repair")
    for table, spec in wanted.items():
        reflected = inspector.get_columns(table, schema=schema)
        if any(c.get("identity") or c.get("computed") for c in reflected):
            raise SchemaMismatch(f"Unexpected generated columns: {table}")
        columns = {
            c["name"]: (
                type_name(c["type"]),
                c["nullable"],
                expression(c.get("default")),
            )
            for c in reflected
        }
        checks = {
            c["name"]: expression(c["sqltext"])
            for c in inspector.get_check_constraints(table, schema=schema)
        }
        indexes = {}
        for index in inspector.get_indexes(table, schema=schema):
            if index.get("duplicates_constraint"):
                continue
            options = index.get("dialect_options", {})
            indexes[index["name"]] = (
                index["column_names"],
                bool(index["unique"]),
                expression(options.get("postgresql_where")),
            )
            # No baseline custom/vector/FTS indexes or INCLUDE/opclass/storage options.
            if any(v for k, v in options.items() if k != "postgresql_where"):
                raise SchemaMismatch(f"Unexpected index options: {table}")
        reflected_fks = inspector.get_foreign_keys(table, schema=schema)
        foreign_keys = sorted(
            (f["constrained_columns"], f["referred_table"], f["referred_columns"])
            for f in reflected_fks
        )
        expected_fk_options = (
            {"ondelete": "CASCADE"}
            if table in F06_TABLES | F07_TABLES | F08_TABLES
            else {}
        )
        if any(
            f.get("options", {}) != expected_fk_options
            or f.get("referred_schema") not in (None, schema)
            for f in reflected_fks
        ):
            raise SchemaMismatch(f"Foreign key options/schema differ: {table}")
        actual = {
            "columns": columns,
            "checks": checks,
            "indexes": indexes,
            "pk": inspector.get_pk_constraint(table, schema=schema)[
                "constrained_columns"
            ],
            "fks": foreign_keys,
            "unique": sorted(
                u["column_names"]
                for u in inspector.get_unique_constraints(table, schema=schema)
            ),
        }
        expected_spec = {
            **spec,
            "checks": {k: expression(v) for k, v in spec["checks"].items()},
        }
        expected_spec["columns"] = {
            k: (t, n, expression(d)) for k, (t, n, d) in spec["columns"].items()
        }
        expected_spec["indexes"] = {
            k: (cols, unique, expression(where))
            for k, (cols, unique, where) in spec["indexes"].items()
        }
        if table == "web_run_snapshots" and expected != "web_execution_v1":
            del expected_spec["columns"]["usage_receipts"]
            del expected_spec["columns"]["usage_complete"]
        for category, value in actual.items():
            if value != expected_spec[category]:
                raise SchemaMismatch(
                    f"Schema drift: {table} {category}; restore/repair after review, never auto-stamp"
                )
    return tuple(sorted(wanted))


def assert_migration_ready(connection):
    from alembic.config import Config
    from alembic.runtime.migration import MigrationContext
    from alembic.script import ScriptDirectory

    config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    heads = ScriptDirectory.from_config(config).get_heads()
    schema = connection.scalar(text("SELECT current_schema()"))
    if len(heads) != 1 or MigrationContext.configure(
        connection, opts={"version_table_schema": schema}
    ).get_current_heads() != tuple(heads):
        raise SchemaMismatch(
            "Database revision is not the single application head; run the deployment migration job"
        )
    check_schema(connection, heads[0], allow_version=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--expected", choices=["core_baseline"], required=True)
    args = parser.parse_args()
    from app.db.session import engine

    try:
        with engine.connect() as connection, connection.begin():
            connection.execute(text("SET TRANSACTION READ ONLY"))
            check_schema(connection, args.expected)
    except SchemaMismatch as error:
        print(str(error), file=sys.stderr)
        return 1
    except SQLAlchemyError:
        print(
            "Database inspection unavailable; check connection configuration and permissions",
            file=sys.stderr,
        )
        return 2
    print("Verified core_baseline schema; no data or version state changed")
    return 0


# Frozen below from the reviewed Phase 1 + F05 declarations, not imported at runtime.
SCHEMA_MANIFEST = {
    "candidate_evidence": {
        "checks": {
            "ck_evidence_source_type": "source_type IN ('resume_statement', "
            "'user_statement', "
            "'artifact_excerpt', "
            "'not_established')",
            "ck_evidence_verification_status": "verification_status IN "
            "('project_backed', "
            "'resume_claimed', "
            "'self_reported')",
            "ck_evidence_version_positive": "profile_version >= 1",
        },
        "columns": {
            "evidence_id": ("varchar", False, None),
            "profile_id": ("varchar", False, None),
            "profile_version": ("integer", False, None),
            "skill": ("varchar", False, None),
            "source_excerpt": ("text", False, None),
            "source_id": ("varchar", False, None),
            "source_type": ("varchar", False, None),
            "verification_status": ("varchar", False, None),
        },
        "fks": [(["profile_id"], "candidate_profiles", ["id"])],
        "indexes": {"ix_candidate_evidence_profile_id": (["profile_id"], False, None)},
        "pk": ["evidence_id"],
        "unique": [],
    },
    "candidate_profiles": {
        "checks": {"ck_profiles_version_positive": "profile_version >= 1"},
        "columns": {
            "created_at": ("timestamp with time zone", False, "now()"),
            "id": ("varchar", False, None),
            "is_confirmed": ("boolean", False, None),
            "name": ("varchar", False, None),
            "profile_version": ("integer", False, None),
            "raw_resume_text": ("text", False, None),
        },
        "fks": [],
        "indexes": {},
        "pk": ["id"],
        "unique": [],
    },
    "job_embeddings": {
        "checks": {"ck_job_embeddings_dimension": "dimension = 768"},
        "columns": {
            "content_hash": ("varchar", False, None),
            "dimension": ("integer", False, None),
            "embedding": ("vector(768)", False, None),
            "job_id": ("varchar", False, None),
            "model_id": ("varchar", False, None),
        },
        "fks": [(["job_id"], "jobs", ["job_id"])],
        "indexes": {},
        "pk": ["job_id"],
        "unique": [],
    },
    "job_metadata": {
        "checks": {"ck_job_metadata_status": "source_status IN ('active', 'closed')"},
        "columns": {
            "captured_at": ("timestamp with time zone", False, None),
            "content_hash": ("varchar", False, None),
            "dedup_key": ("varchar", False, None),
            "is_duplicate": ("boolean", False, None),
            "job_id": ("varchar", False, None),
            "source_status": ("varchar", False, None),
        },
        "fks": [(["job_id"], "jobs", ["job_id"])],
        "indexes": {"ix_job_metadata_dedup_key": (["dedup_key"], False, None)},
        "pk": ["job_id"],
        "unique": [],
    },
    "jobs": {
        "checks": {
            "ck_jobs_min_yoe_nonnegative_finite": "norm_min_yoe >= 0 AND norm_min_yoe < "
            "'Infinity'::float8",
            "ck_jobs_remote_region": "norm_remote_region IN ('india_eligible', "
            "'global_remote', 'non_india_restricted', 'unknown')",
            "ck_jobs_work_mode": "norm_work_mode IN ('remote', 'hybrid', 'onsite', "
            "'unknown')",
        },
        "columns": {
            "company": ("varchar", False, None),
            "constraint_excerpts": ("jsonb", False, None),
            "excerpts": ("jsonb", False, None),
            "job_id": ("varchar", False, None),
            "norm_cities": ("jsonb", False, None),
            "norm_degree_completed_required": ("boolean", True, None),
            "norm_min_yoe": ("double precision", True, None),
            "norm_remote_region": ("varchar", False, None),
            "norm_student_eligible": ("boolean", True, None),
            "norm_work_mode": ("varchar", False, None),
            "raw_description": ("text", False, None),
            "search_tsv": ("tsvector", True, None),
            "source_url": ("text", False, None),
            "title": ("varchar", False, None),
        },
        "fks": [],
        "indexes": {},
        "pk": ["job_id"],
        "unique": [],
    },
    "preferences": {
        "checks": {"ck_preferences_version_positive": "version >= 1"},
        "columns": {
            "created_at": ("timestamp with time zone", False, "now()"),
            "hard_constraints": ("jsonb", False, None),
            "id": ("varchar", False, None),
            "is_active": ("boolean", False, None),
            "profile_id": ("varchar", False, None),
            "soft_preferences": ("jsonb", False, None),
            "update_note": ("text", False, None),
            "version": ("integer", False, None),
        },
        "fks": [(["profile_id"], "candidate_profiles", ["id"])],
        "indexes": {
            "ix_preferences_one_active_per_profile": (
                ["profile_id"],
                True,
                "is_active = true",
            ),
            "ix_preferences_profile_id": (["profile_id"], False, None),
        },
        "pk": ["id"],
        "unique": [],
    },
    "search_runs": {
        "checks": {
            "ck_search_runs_cost": "estimated_cost_usd >= 0 AND estimated_cost_usd "
            "< 'Infinity'::float8",
            "ck_search_runs_latency": "latency_ms >= 0 AND latency_ms < "
            "'Infinity'::float8",
            "ck_search_runs_preference_version": "preference_version >= 1",
            "ck_search_runs_profile_version": "profile_version >= 1",
            "ck_search_runs_tokens": "total_tokens >= 0",
        },
        "columns": {
            "created_at": ("timestamp with time zone", False, "now()"),
            "estimated_cost_usd": ("double precision", False, None),
            "latency_ms": ("double precision", False, None),
            "needs_review_list": ("jsonb", False, None),
            "preference_version": ("integer", False, None),
            "profile_id": ("varchar", False, None),
            "profile_version": ("integer", False, None),
            "query": ("text", False, None),
            "rejected_counterfactuals": ("jsonb", False, None),
            "run_id": ("varchar", False, None),
            "shortlist": ("jsonb", False, None),
            "status": ("varchar", False, None),
            "system_variant": ("varchar", False, None),
            "total_tokens": ("integer", False, None),
            "used_mock_fallback": ("boolean", False, None),
        },
        "fks": [(["profile_id"], "candidate_profiles", ["id"])],
        "indexes": {"ix_search_runs_profile_id": (["profile_id"], False, None)},
        "pk": ["run_id"],
        "unique": [],
    },
    "traces": {
        "checks": {
            "ck_traces_duration": "duration_ms >= 0 AND duration_ms < "
            "'Infinity'::float8",
            "ck_traces_step_index": "step_index >= 0",
            "ck_traces_tokens": "tokens_used >= 0",
        },
        "columns": {
            "agent_name": ("varchar", False, None),
            "duration_ms": ("double precision", False, None),
            "outcome": ("varchar", False, None),
            "payload_summary": ("jsonb", False, None),
            "run_id": ("varchar", False, None),
            "step_index": ("integer", False, None),
            "tokens_used": ("integer", False, None),
            "tool_or_action": ("varchar", False, None),
            "trace_id": ("varchar", False, None),
        },
        "fks": [(["run_id"], "search_runs", ["run_id"])],
        "indexes": {"ix_traces_run_id": (["run_id"], False, None)},
        "pk": ["trace_id"],
        "unique": [],
    },
    "web_profile_ownership": {
        "checks": {},
        "columns": {
            "created_at": ("timestamp with time zone", False, "now()"),
            "profile_id": ("varchar", False, None),
            "session_id": ("varchar", False, None),
        },
        "fks": [
            (["profile_id"], "candidate_profiles", ["id"]),
            (["session_id"], "web_sessions", ["id"]),
        ],
        "indexes": {
            "ix_web_profile_ownership_session_id": (["session_id"], False, None)
        },
        "pk": ["profile_id"],
        "unique": [],
    },
    "web_sessions": {
        "checks": {
            # PostgreSQL's pretty-printed CHECK omits these parentheses because
            # AND binds more tightly than OR.
            "ck_web_session_deleted": "deleted_at IS NULL OR revoked_at IS NOT "
            "NULL AND work_drained = true",
            "ck_web_session_expiry": "expires_at > created_at",
        },
        "columns": {
            "created_at": ("timestamp with time zone", False, "now()"),
            "deleted_at": ("timestamp with time zone", True, None),
            "deletion_expires_at": ("timestamp with time zone", True, None),
            "deletion_requested_at": ("timestamp with time zone", True, None),
            "deletion_token_hash": ("varchar(64)", True, None),
            "expires_at": ("timestamp with time zone", False, None),
            "id": ("varchar", False, None),
            "revoked_at": ("timestamp with time zone", True, None),
            "token_hash": ("varchar(64)", False, None),
            "work_drained": ("boolean", False, None),
        },
        "fks": [],
        "indexes": {"ix_web_sessions_expires_at": (["expires_at"], False, None)},
        "pk": ["id"],
        "unique": [["deletion_token_hash"], ["token_hash"]],
    },
    "web_profile_extractions": {
        "checks": {
            "ck_web_profile_extraction_origin": "origin = 'fictional_sample' AND operation_id IS NULL OR "
            "origin IN ('pasted_text', 'pdf_text', 'vision_transcription', 'unavailable') "
            "AND operation_id IS NOT NULL",
        },
        "columns": {
            "profile_id": ("varchar", False, None),
            "origin": ("varchar", False, None),
            "operation_id": ("varchar", True, None),
        },
        "fks": [(["profile_id"], "candidate_profiles", ["id"])],
        "indexes": {},
        "pk": ["profile_id"],
        "unique": [["operation_id"]],
    },
    "web_run_snapshots": {
        "checks": {},
        "columns": {
            "run_id": ("varchar", False, None),
            "task_id": ("varchar", False, None),
            "provenance": ("jsonb", False, None),
            "evidence": ("jsonb", True, None),
            "trace": ("jsonb", False, None),
            "usage_receipts": ("jsonb", True, None),
            "usage_complete": ("boolean", True, None),
        },
        "fks": [(["run_id"], "search_runs", ["run_id"])],
        "indexes": {},
        "pk": ["run_id"],
        "unique": [["task_id"]],
    },
    "web_mutations": {
        "checks": {},
        "columns": {
            "digest": ("varchar(64)", False, None),
            "id": ("varchar", False, None),
            "key": ("varchar(128)", False, None),
            "operation": ("varchar", False, None),
            "resource_id": ("varchar", True, None),
            "response": ("jsonb", True, None),
            "session_id": ("varchar", False, None),
            "status": ("varchar", False, None),
        },
        "fks": [(["session_id"], "web_sessions", ["id"])],
        "indexes": {},
        "pk": ["id"],
        "unique": [["session_id", "operation", "key"]],
    },
    "web_search_tasks": {
        "checks": {
            "ck_web_task_status": "status IN ('queued', "
            "'running', 'cancelling', "
            "'completed', 'partial', "
            "'failed', 'timed_out', "
            "'cancelled')"
        },
        "columns": {
            "active_stage": ("varchar", True, None),
            "cancellation_requested": ("boolean", False, None),
            "created_at": ("timestamp with time zone", False, None),
            "deadline_at": ("timestamp with time zone", False, None),
            "error_code": ("varchar", True, None),
            "finished_at": ("timestamp with time zone", True, None),
            "id": ("varchar", False, None),
            "input_snapshot": ("jsonb", False, None),
            "last_event_seq": ("integer", False, None),
            "mutation_id": ("varchar", False, None),
            "profile_id": ("varchar", False, None),
            "provenance": ("jsonb", False, None),
            "run_id": ("varchar", False, None),
            "session_id": ("varchar", False, None),
            "source_mode": ("varchar", False, None),
            "started_at": ("timestamp with time zone", True, None),
            "status": ("varchar", False, None),
            "worker_id": ("varchar", True, None),
        },
        "fks": [
            (["mutation_id"], "web_mutations", ["id"]),
            (["profile_id"], "candidate_profiles", ["id"]),
            (["run_id"], "search_runs", ["run_id"]),
            (["session_id"], "web_sessions", ["id"]),
        ],
        "indexes": {
            "ix_web_tasks_one_active_per_session": (
                ["session_id"],
                True,
                "status IN ('queued', 'running', 'cancelling')",
            ),
            "ix_web_tasks_queue": (["status", "created_at", "id"], False, None),
        },
        "pk": ["id"],
        "unique": [["mutation_id"], ["run_id"]],
    },
    "web_task_events": {
        "checks": {},
        "columns": {
            "payload": ("jsonb", False, None),
            "seq": ("integer", False, None),
            "task_id": ("varchar", False, None),
        },
        "fks": [(["task_id"], "web_search_tasks", ["id"])],
        "indexes": {},
        "pk": ["task_id", "seq"],
        "unique": [],
    },
    "web_extractions": {
        "checks": {},
        "columns": {
            "cancellation_requested": ("boolean", False, None),
            "deadline_at": ("timestamp with time zone", False, None),
            "error_code": ("varchar", True, None),
            "id": ("varchar", False, None),
            "profile_id": ("varchar", True, None),
            "session_id": ("varchar", False, None),
            "status": ("varchar", False, None),
            "usage": ("jsonb", True, None),
        },
        "fks": [
            (["id"], "web_mutations", ["id"]),
            (["session_id"], "web_sessions", ["id"]),
        ],
        "indexes": {"ix_web_one_extraction": (["status"], True, "status = 'pending'")},
        "pk": ["id"],
        "unique": [],
    },
    "web_quotas": {
        "checks": {},
        "columns": {
            "count": ("integer", False, None),
            "day": ("date", False, None),
            "operation": ("varchar", False, None),
            "scope": ("varchar", False, None),
        },
        "fks": [],
        "indexes": {},
        "pk": ["day", "operation", "scope"],
        "unique": [],
    },
    "web_worker_state": {
        "checks": {},
        "columns": {
            "name": ("varchar", False, None),
            "polled_at": ("timestamp with time zone", False, None),
            "paid_ready": ("boolean", False, None),
            "backend_pid": ("integer", False, None),
            "worker_id": ("varchar", False, None),
        },
        "fks": [],
        "indexes": {},
        "pk": ["name"],
        "unique": [],
    },
}


if __name__ == "__main__":
    raise SystemExit(main())
