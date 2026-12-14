"""Durable task submission, status, event pagination and cancellation."""

from typing import Annotated

from fastapi import APIRouter, Query, Request, Response

from app.services import web_tasks
from app.services.web_execution import fresh_configured
from app.services.web_idempotency import complete_mutation, reserve_mutation
from app.services.web_limits import QuotaExceeded, trusted_client_ip, worker_available
from app.services.web_sessions import SessionAccessError
from app.web.contracts import EventPage, Identifier, SearchTask, SearchTaskInput
from app.web.dependencies import ActiveSession, WebDb
from app.web.mutation_guard import MutationKey, safe_error

router = APIRouter()


@router.post("/search-tasks", status_code=202, response_model=SearchTask)
def submit(
    request: Request,
    body: SearchTaskInput,
    db: WebDb,
    session: ActiveSession,
    key: MutationKey,
):
    mutation, created = reserve_mutation(
        db, session, "search_submit", key, body.model_dump(mode="json")
    )
    if not created:
        return web_tasks.task_view(
            web_tasks.owned_task(db, session, mutation.resource_id)
        )
    try:
        config = request.app.state.web_settings
        fresh = fresh_configured(config) and worker_available(db)
        if config.WEB_PAID_WORK_ENABLED and not fresh:
            raise SessionAccessError("execution_disabled")
        task = web_tasks.submit_task(
            db,
            session,
            body,
            mutation,
            config,
            fresh=fresh,
            client_ip=trusted_client_ip(request, config),
        )
    except QuotaExceeded:
        return safe_error(request, "quota_exceeded", retry_after_seconds=60)
    except web_tasks.StaleTaskVersion as error:
        field = (
            "current_profile_version"
            if error.code == "profile_version_conflict"
            else "current_preference_version"
        )
        return safe_error(request, error.code, **{field: error.current_version})
    except web_tasks.QueueBusy as error:
        return safe_error(
            request, "queue_full", retry_after_seconds=1, operation_id=error.task_id
        )
    result = web_tasks.task_view(task)
    complete_mutation(mutation, task.id)
    db.commit()
    return result


@router.get("/search-tasks/{task_id}", response_model=SearchTask)
def status(task_id: Identifier, db: WebDb, session: ActiveSession):
    return web_tasks.task_view(web_tasks.owned_task(db, session, task_id))


@router.get("/search-tasks/{task_id}/events", response_model=EventPage)
def events(
    task_id: Identifier,
    db: WebDb,
    session: ActiveSession,
    after_seq: Annotated[int, Query(ge=0, le=2**31 - 1)] = 0,
):
    return web_tasks.event_page(
        db, web_tasks.owned_task(db, session, task_id), after_seq
    )


@router.post(
    "/search-tasks/{task_id}/cancel",
    response_model=SearchTask,
    responses={202: {"model": SearchTask}},
)
def cancel(
    task_id: Identifier,
    response: Response,
    db: WebDb,
    session: ActiveSession,
    key: MutationKey,
):
    task = web_tasks.owned_task(db, session, task_id, lock=True)
    mutation, created = reserve_mutation(
        db, session, "search_cancel", key, {"task_id": task_id}
    )
    if created:
        web_tasks.cancel_task(db, task)
        complete_mutation(mutation, task.id)
    response.status_code = 202 if task.status == "cancelling" else 200
    result = web_tasks.task_view(task)
    db.commit()
    return result
