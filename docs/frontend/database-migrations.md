# F05 database and session operating notes

F05 adds `web_sessions` and `web_profile_ownership` to the unchanged eight-table
core. Its linear Alembic history is `core_baseline` → `web_sessions_v1`.
There is one standard `alembic_version` table and no custom migration ledger or
migration locking service. Run exactly one deployment migration job before API
or worker startup. Concurrent migration jobs are unsupported.

## Connection configuration and adoption

Run commands from the repository root. `app.config.Settings` reads `DATABASE_URL`
from the process environment or the existing local `.env`. Alembic and the
checker use the same setting. Keep credentials in a protected `.env` or deployment
secret store; do not pass a URL on the command line, echo it, or commit `.env`.
The operational schema is PostgreSQL's `current_schema()` (normally `public`).
Provision PostgreSQL 16 and the `vector` extension in the target database first.
No migration installs PostgreSQL or changes an existing extension.

Before adopting an existing database:

1. Stop API/Gradio/bootstrap/worker processes and all other schema writers.
2. Take a database backup with your normal secret-aware backup tooling and
   verify that it can be restored. Select the intended connection securely.
3. Run the read-only checker. Continue only on exit 0.
4. Stamp **only** the verified core baseline, then apply the additive web revision.

```bash
uv run python scripts/check_db_baseline.py --expected core_baseline
uv run alembic stamp core_baseline
uv run alembic upgrade head
uv run alembic current
```

The checker never writes. It refuses an existing `alembic_version` table,
including an empty one. Alembic independently rechecks equivalence when stamping
and rejects `stamp head`, an unknown revision, partial schema or existing version
history. Stamping only records the baseline; it creates no web tables.

For an **empty database** with the extension already provisioned:

```bash
uv run alembic upgrade head
uv run alembic current
```

Do not stamp an empty database. Do not execute baseline CREATE statements against
legacy tables. A second `upgrade head` does nothing. Later steps add new reviewed
revisions and extend the readiness manifest; do not rewrite applied revisions.
Offline SQL/stamping is intentionally disabled because it bypasses inspection.
Downgrades are intentionally unsupported; restore a verified backup for rollback.

On failure: leave the DB stopped, inspect the named table/category with trusted
DB tooling, compare it with the frozen manifest and your backup, and explicitly
repair or restore. Do not drop application data, swallow duplicate-table errors,
blindly stamp, or use `IF NOT EXISTS` to hide drift. Checker exit 1 means schema
mismatch; exit 2 means connection/inspection unavailable. Diagnostics omit
credentials, driver errors, SQL parameters and résumé text.

## Frozen schema manifest and audit boundary

`scripts/check_db_baseline.py::SCHEMA_MANIFEST` records each column's PostgreSQL
type, nullability and server default, primary key, foreign keys, unique/check
constraints and named indexes. It is a frozen declaration, not a runtime import
of changing models. Each revision contains reviewed explicit Alembic DDL.

| Core table | Columns / required indexes and relationships |
| --- | --- |
| `candidate_profiles` | String ID; name/resume; version/confirmation; `created_at=now()`; positive version check |
| `candidate_evidence` | Evidence PK; indexed profile FK; skill/provenance/source/version; allowed-source/status checks |
| `preferences` | Preference PK; indexed profile FK; version/active/JSONB constraints/preferences/note/time; unique partial index on profile WHERE `is_active=true` |
| `jobs` | Job PK; source/title/company/description; JSONB excerpts and normalized constraints; nullable TSVECTOR/eligibility/YOE; allowed-value and finite YOE checks |
| `job_metadata` | Job PK/FK; capture/hash/status/dedup/duplicate flag; dedup index and allowed-status check |
| `job_embeddings` | Job PK/FK; model/dimension/hash; `vector(768)` and dimension=768 check |
| `search_runs` | Run PK; indexed profile FK; pinned versions/query/variant/status; JSONB result arrays; finite nonnegative usage/time/cost checks |
| `traces` | Trace PK; indexed run FK; step/agent/action/time/outcome/tokens/JSONB summary; nonnegative checks |

The audited source declares six secondary core indexes: evidence.profile,
preferences.profile, preferences' partial uniqueness, metadata.dedup,
search_runs.profile and traces.run. It declares **no** GIN, HNSW or IVFFlat index,
custom trigger or PostgreSQL enum. These are not silently added. Python-side
defaults are not server defaults; only the declared `now()` defaults are emitted.
The checker rejects extra/missing indexes, unexpected index options, enums,
sequences, views, triggers, generated columns and invalid/deferred constraints.
Expression comparison removes PostgreSQL's known cast/wrapper formatting while
preserving Boolean grouping and quoted string values.

Direct inspection of the development DB was unavailable in the implementation
sandbox. The source audit is complete; actual DB equivalence and real DDL tests
remain unverified until the local gate succeeds. The eight-table count alone is
never accepted as equivalence proof.

## Startup and private boundary

| Setting | Behaviour |
| --- | --- |
| `WEB_MODE=local` (default) | Explicit development/legacy compatibility; preserves nine legacy endpoints. Never expose this mode publicly. |
| `WEB_MODE=production` | Removes legacy private endpoints and API docs/OpenAPI routes; retains health/readiness plus the authenticated web adapter. Startup and `/ready` check schema/head; no DDL or migrations. |
| `WEB_SERVICE_TOKEN` | Private gateway credential, at least 32 characters. Required for **all** web endpoints even in local mode; never forwarded to a browser. Production refuses an absent/short token. |
| `WEB_SESSION_RETENTION_HOURS=24` | Fixed session expiry; expired sessions immediately lose resource access. |
| `WEB_DELETION_RECEIPT_HOURS=24` | Restricted receipt lifetime from deletion request. |
| `WEB_PAID_WORK_ENABLED=false` | F05 has no task admission/paid endpoints. Enabling work with the no-work adapter fails at composition. |

Headers are `X-CM-Service-Token`, `X-CM-Session-Token` and, only for deletion-status
reads, `X-CM-Deletion-Receipt`. Ambiguous duplicate credential headers are rejected.
Tokens are not URL parameters. Raw session authority is returned only by
`POST /web/v1/sessions` to the authenticated gateway; DB storage holds SHA-256
hashes of random 256-bit tokens. All `/web/*` responses use `Cache-Control: no-store`.
The Node gateway/cookie layer arrives in F09. Production ingress still needs to
keep FastAPI private; deploy configuration is F22's responsibility.

The initialization audit found `app/db/session.py::init_db` and its caller in
`scripts/bootstrap_demo.py`. Production `init_db` now only checks readiness;
local legacy setup creates only core tables. No edit to the existing bootstrap
work was required. Core and web metadata are both loaded for autogenerate, and
automatic DROP proposals are rejected. No worker exists in F05.

## Ownership, expiry and deletion

The Python service locks the authenticated session row for every resource
operation. New profile writes must insert ownership in the **same transaction**;
F06 owns those profile endpoints. Profile/run lookup helpers join ownership and
return the same safe `not_found` error for a missing or foreign resource. Retain
the session lock until publication commits; never publish using a detached
authorization check. Active profile currently means the newest owned profile;
task/run selections remain null until their owning steps implement them.

DELETE can be retried using the original session token, including after expiry
or revocation, but grants no other resource access. It commits revocation first,
then requests cancellation and tests drain through `SessionWorkLifecycle`.
An adapter failure cannot undo revocation. While work is not drained the response
is 202/pending. Only after drain can cleanup remove future private adapter data,
traces/feedback, runs, evidence, preferences, ownership and profiles, in FK order.
Shared jobs, metadata, embeddings and unowned evaluation profiles are preserved.

A domain-separated one-way derivation creates a stable deletion receipt for
duplicate DELETE requests without storing the raw receipt. The receipt authorizes
only `GET /web/v1/session/deletion`, never session/resource access or mutations;
polling itself does not trigger cleanup. The no-work adapter is valid only while
work is disabled. F07 adds queued cancellation; F08 must confirm extraction and
running-work shutdown and resume pending cleanup before reporting completion.

`cleanup_expired_sessions` is a bounded maintenance hook that revokes expired
sessions, applies the same drain/cleanup boundary and purges completed tombstones
after receipt expiry. F08/F22 must schedule it. Expiry enforcement does not depend
on the sweep, but automatic physical retention cleanup is not deployed by F05.

## Verification

```bash
docker compose up -d db
uv run pytest -q --tb=short -x tests/test_sessions_web.py tests/test_migrations_web.py tests/test_api_endpoints.py
uv run ruff check app/web app/services/web_sessions.py app/db/web_models.py alembic scripts/check_db_baseline.py
```

New tests create randomly named `cm_f05_test_*` databases, require CREATE DATABASE
and pgvector permissions, and drop only those disposable databases. They do not
adopt, stamp or migrate the developer's application DB. The existing API regression
tests use rollback-isolated schemas. All model work in those legacy regressions
uses their existing explicit provider doubles; F05 adds no live Gemini checks.
Full gateway/browser/worker integration is deferred to F19, active-work deletion
to F07/F08. The rolling progress log records actual gate results.

An older unit assertion, `tests/test_db_init.py::test_exact_eight_models_and_columns`,
expects the shared metadata to contain exactly eight tables. Importing the web
adapter registers the two additive web tables, so that assertion now fails in
combined collection. Its core-column checks should remain, but the table inventory
assertion needs an explicitly authorized update. That file is outside F05's owned
files and was left unchanged; this is a separate regression blocker.
