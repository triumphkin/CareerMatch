"""Atomic operation counts for one UTC day. Counts are not a currency limit."""

from datetime import UTC, datetime, timedelta
from hashlib import sha256
from hmac import digest
from ipaddress import ip_address, ip_network

from sqlalchemy import delete, select, text
from sqlalchemy.dialects.postgresql import insert

from app.db.web_models import WebQuotaORM, WebWorkerStateORM

EXTRACTION_LOCK = 0x434D5F4558545241
WORKER_LOCK = 0x434D5F574F524B52


class QuotaExceeded(Exception):
    pass


def worker_available(db):
    cutoff = datetime.now(UTC) - timedelta(seconds=5)
    return (
        db.scalar(
            select(WebWorkerStateORM.name).where(
                WebWorkerStateORM.name == "search",
                WebWorkerStateORM.polled_at >= cutoff,
                WebWorkerStateORM.paid_ready.is_(True),
                text(
                    "EXISTS (SELECT 1 FROM pg_locks WHERE locktype = 'advisory' "
                    "AND granted AND pid = web_worker_state.backend_pid "
                    "AND classid::bigint = :high AND objid::bigint = :low AND objsubid = 1 "
                    "AND database = (SELECT oid FROM pg_database WHERE datname = current_database()))"
                ).bindparams(high=WORKER_LOCK >> 32, low=WORKER_LOCK & 0xFFFFFFFF),
            )
        )
        is not None
    )


def trusted_client_ip(request, config):
    if not config.WEB_TRUSTED_INGRESS or request.client is None:
        return None
    supplied = request.headers.getlist("x-cm-client-ip")
    if len(supplied) != 1:
        return None
    try:
        peer = ip_address(request.client.host)
        if any(peer in ip_network(net) for net in config.WEB_TRUSTED_INGRESS):
            return str(ip_address(supplied[0]))
    except ValueError:
        return None
    return None


def lock_extraction_admission(db):
    db.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": EXTRACTION_LOCK})


def prune_old_quotas(db, now):
    """Retain the current UTC day's accounting and drop older identifiers."""
    db.execute(delete(WebQuotaORM).where(WebQuotaORM.day < now.astimezone(UTC).date()))


def consume_quota(db, config, operation, session_id, client_ip=None, *, now=None):
    """Caller holds the session lock and commits this with the idempotency record."""
    day = (now or datetime.now(UTC)).astimezone(UTC).date()
    global_limit = {
        "search": config.WEB_SEARCH_DAILY_LIMIT,
        "extraction": config.WEB_EXTRACTION_DAILY_LIMIT,
    }[operation]
    scopes = [
        ("global", global_limit),
        ("session:" + session_id, config.WEB_SESSION_DAILY_LIMIT),
    ]
    if client_ip:
        address_hash = digest(
            config.WEB_SERVICE_TOKEN.encode(), f"{day}:{client_ip}".encode(), sha256
        ).hex()
        scopes.append(("ip:" + address_hash, config.WEB_IP_DAILY_LIMIT))
    # Savepoint ensures the global increment is undone if a narrower cap rejects.
    with db.begin_nested():
        for scope, limit in scopes:
            stmt = insert(WebQuotaORM).values(
                day=day, operation=operation, scope=scope, count=1
            )
            stmt = stmt.on_conflict_do_update(
                index_elements=["day", "operation", "scope"],
                set_={"count": WebQuotaORM.count + 1},
                where=WebQuotaORM.count < limit,
            ).returning(WebQuotaORM.count)
            if db.scalar(stmt) is None:
                raise QuotaExceeded()
