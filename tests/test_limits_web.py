"""Quota decisions contend on real PostgreSQL rows and survive new sessions."""

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta
from threading import Barrier

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session
from test_migrations_web import migrate, postgres_db  # noqa: F401 -- pytest fixture

from app.config import settings
from app.db.web_models import WebQuotaORM
from app.services.web_execution import fresh_configured
from app.services.web_limits import QuotaExceeded, consume_quota, worker_available
from app.workers.web_worker import Worker


def test_quota_last_slot_and_utc_rollover(postgres_db):  # noqa: F811
    migrate(postgres_db)
    config = settings.model_copy(update={"WEB_SEARCH_DAILY_LIMIT": 1})
    now = datetime(2026, 12, 11, 23, 59, tzinfo=UTC)
    barrier = Barrier(2, timeout=5)

    def reserve(number):
        barrier.wait()
        try:
            with Session(postgres_db) as db, db.begin():
                consume_quota(db, config, "search", str(number), now=now)
        except QuotaExceeded:
            return False
        return True

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(reserve, range(2))) == [False, True]
    with Session(postgres_db) as db, db.begin():
        consume_quota(db, config, "extraction", "fresh-cookie", now=now)
        consume_quota(
            db, config, "search", "fresh-cookie", now=now + timedelta(minutes=1)
        )
    with Session(postgres_db) as db:
        totals = db.execute(
            select(WebQuotaORM.operation, WebQuotaORM.count).where(
                WebQuotaORM.scope == "global"
            )
        ).all()
        assert sorted(totals) == [("extraction", 1), ("search", 1), ("search", 1)]


@pytest.mark.parametrize("key,expected", [("", False), ("test-only", True)])
def test_fresh_readiness_requires_provider_and_live_ownership(
    postgres_db,  # noqa: F811 -- pytest injects the imported fixture
    key,
    expected,
):
    migrate(postgres_db)
    config = settings.model_copy(
        update={
            "DATABASE_URL": postgres_db.url.render_as_string(hide_password=False),
            "WEB_PAID_WORK_ENABLED": True,
            "GEMINI_API_KEY": key,
        }
    )
    assert fresh_configured(config) is expected
    with Worker(config), Session(postgres_db) as db:
        assert worker_available(db) is expected
    with Session(postgres_db) as db:
        assert not worker_available(db)
