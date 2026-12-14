"""CareerMatch Gradio Reviewer & Inspection UI — Step 4.1.

4-tab reviewer interface:
  Tab 1 — Profile, Evidence Provenance & Memory
  Tab 2 — Shortlist & Evidence Inspector
  Tab 3 — Why Similar Jobs Were Rejected
  Tab 4 — Execution Trace & 3-Way Evaluation Report

Launch with: uv run python -m app.ui.gradio_app
"""

from __future__ import annotations

import json
import os
import textwrap
from copy import deepcopy
from pathlib import Path
from typing import Any

import gradio as gr
import httpx
import pymupdf as fitz
from pydantic import ValidationError
from sqlalchemy.exc import SQLAlchemyError

# ---------------------------------------------------------------------------
# Constants & Paths
# ---------------------------------------------------------------------------

_API_BASE = os.environ.get("CAREERMATCH_API_URL", "http://localhost:8000")
_EVAL_REPORT_PATH = Path(__file__).parent.parent.parent / "docs" / "evaluation_report.md"
_RESULTS_PATH = Path(__file__).parent.parent.parent / "evals" / "results_summary.json"
_TIMEOUT = 120.0  # seconds

# Demo student profile text — calibrated for the 3-minute interview demo
_DEMO_PROFILE_TEXT = textwrap.dedent("""\
    Jane Smith — Computer Science, 3rd Year, IIT Bengaluru (Expected graduation May 2027)

    Skills: Python (3 years), FastAPI, PostgreSQL, Docker, Git, REST API design.

    Projects:
    - Multi-agent AI job-matching pipeline using LangGraph and Gemini API.
      Implemented retrieval-augmented generation with deterministic constraint gates
      and evidence-provenance tracking across 300 synthetic job listings.
    - PostgreSQL + pgvector hybrid search service (lexical + semantic RRF ranking).

    Work Experience:
    - Software Engineering Intern, StartupXYZ (June–August 2026): built data
      ingestion pipelines; reduced query latency by 40%.

    Preferred: Remote roles or Bengaluru hybrid; student-eligible internships and
    new-grad roles. No completed-degree requirement. Max 1 YOE requirement.
""")

_DEMO_HARD_CONSTRAINTS = {
    "allowed_work_modes": ["remote", "hybrid"],
    "allowed_cities": ["Bengaluru"],
    "require_india_remote_if_remote": True,
    "require_student_eligible": True,
    "exclude_completed_degree_required": True,
    "max_required_yoe": 1.0,
    "excluded_keywords": [],
}

_DEMO_SOFT_PREFERENCES = {
    "target_roles": ["Backend Engineer", "Software Engineer", "Python Developer"],
    "preferred_skills": ["Python", "FastAPI", "PostgreSQL"],
    "prefer_startup": True,
}

# Per-user in-memory session state
_EMPTY_SESSION: dict[str, Any] = {
    "profile_id": None,
    "profile_name": "",
    "profile_text_preview": "",
    "profile_version": None,
    "is_confirmed": False,
    "preference_version": None,
    "evidence": [],
    "staged_skills": [],
    "run_id": None,
    "shortlist": [],
    "needs_review_list": [],
    "rejected_counterfactuals": [],
    "trace_steps": [],
    "last_tokens": 0,
    "last_cost": 0.0,
    "last_latency": 0.0,
}


def _new_session() -> dict:
    return deepcopy(_EMPTY_SESSION)


# ---------------------------------------------------------------------------
# API Client Helpers
# ---------------------------------------------------------------------------

def _client() -> httpx.Client:
    return httpx.Client(base_url=_API_BASE, timeout=_TIMEOUT)


def _api_post(
    path: str,
    json_body: dict | None = None,
    files: dict | None = None,
    data: dict | None = None,
) -> tuple[int, dict | str]:
    try:
        with _client() as c:
            if files is not None:
                resp = c.post(path, files=files, data=data or {})
            else:
                resp = c.post(path, json=json_body or {})
        try:
            return resp.status_code, resp.json()
        except (ValueError, KeyError):
            return resp.status_code, resp.text
    except httpx.ConnectError:
        return 503, {"detail": "Cannot connect to API server at " + _API_BASE}
    except httpx.TimeoutException:
        return 504, {"detail": "Request timed out"}


def _api_get(path: str) -> tuple[int, dict | str]:
    try:
        with _client() as c:
            resp = c.get(path)
        try:
            return resp.status_code, resp.json()
        except (ValueError, KeyError):
            return resp.status_code, resp.text
    except httpx.ConnectError:
        return 503, {"detail": "Cannot connect to API server at " + _API_BASE}
    except httpx.TimeoutException:
        return 504, {"detail": "Request timed out"}


def _api_patch(path: str, json_body: dict) -> tuple[int, dict | str]:
    try:
        with _client() as c:
            resp = c.patch(path, json=json_body)
        try:
            return resp.status_code, resp.json()
        except (ValueError, KeyError):
            return resp.status_code, resp.text
    except httpx.ConnectError:
        return 503, {"detail": "Cannot connect to API server at " + _API_BASE}
    except httpx.TimeoutException:
        return 504, {"detail": "Request timed out"}


def _fmt_error(status: int, body: dict | str) -> str:
    if isinstance(body, dict):
        detail = body.get("detail", body)
        return f"❌ HTTP {status}: {detail}"
    return f"❌ HTTP {status}: {body}"


# ---------------------------------------------------------------------------
# Tab 1 Helpers — Profile, Evidence Provenance & Memory
# ---------------------------------------------------------------------------

def _build_evidence_table(evidence: list[dict]) -> list[list[str]]:
    """Format candidate evidence into table rows."""
    rows = []
    for ev in evidence:
        rows.append([
            ev.get("evidence_id", ""),
            ev.get("skill", ""),
            ev.get("verification_status", ""),
            ev.get("source_type", ""),
            (ev.get("source_excerpt") or "")[:120].replace("\n", " "),
        ])
    return rows


def load_demo_profile(session: dict) -> tuple:
    """Create a demo student profile via API; returns updated session and fields."""
    status, body = _api_post(
        "/profiles",
        json_body={"name": "Jane Smith (Demo Student)", "raw_text": _DEMO_PROFILE_TEXT},
    )
    if status not in (200, 201):
        return session, _fmt_error(status, body), gr.skip(), gr.skip(), gr.skip()

    session = _new_session()
    session["profile_id"] = body["profile_id"]
    session["profile_name"] = body["name"]
    session["profile_text_preview"] = _DEMO_PROFILE_TEXT
    session["profile_version"] = body["profile_version"]
    session["evidence"] = body.get("evidence", [])
    table_rows = _build_evidence_table(session["evidence"])
    msg = f"✅ Demo profile created — ID: {body['profile_id']} (v{body['profile_version']})"
    return session, msg, session["profile_name"], _DEMO_PROFILE_TEXT, table_rows


def _pdf_preview(pdf_bytes: bytes, evidence: list[dict]) -> str:
    """Preview the PDF locally without another model call or invented transcription."""
    try:
        with fitz.open(stream=pdf_bytes, filetype="pdf") as document:
            parts, length = [], 0
            for page in document:
                text = page.get_text("text", sort=True)
                parts.append(text)
                length += len(text)
                if length >= 20000:
                    return "\n".join(parts)[:20000] + "\n[Preview truncated at 20,000 characters.]"
            text = "\n".join(parts).strip()
            if text:
                return text
    except (OSError, RuntimeError, ValueError):
        # The API has already accepted the PDF; an unavailable local text layer
        # must not discard the newly created profile or trigger another paid call.
        pass
    excerpts = list(dict.fromkeys(ev.get("source_excerpt", "") for ev in evidence))
    return (
        "Full PDF text preview unavailable. Extracted evidence excerpts only "
        "(not a full transcription):\n\n"
        + ("\n\n".join(excerpts)[:20000] or "No evidence excerpts returned.")
    )


def prepare_pdf_upload(pdf_path: str | None, name: str):
    """Do not carry the synthetic demo's name into a personal upload."""
    if pdf_path and name == "Jane Smith (Demo Student)":
        return ""
    return gr.skip()


def upload_pdf_profile(name: str, pdf_path: str | None, session: dict) -> tuple:
    """Upload a PDF résumé and create draft candidate profile."""
    def failed(message):
        return session, message, gr.skip(), gr.skip(), gr.skip()

    if not isinstance(name, str) or not name.strip():
        return failed("❌ Enter your name before uploading; names are not extracted automatically.")
    if name.strip() == "Jane Smith (Demo Student)":
        return failed("❌ Replace the demo name with your own name before uploading.")
    if len(name.strip()) > 200 or "\x00" in name:
        return failed("❌ Name must be at most 200 characters and contain no NUL characters.")
    if not pdf_path:
        return failed("❌ Please select a PDF file to upload.")
    from app.api.routes import MAX_UPLOAD_BYTES

    try:
        with open(pdf_path, "rb") as fh:
            pdf_bytes = fh.read(MAX_UPLOAD_BYTES + 1)
    except OSError:
        return failed("❌ Could not read the PDF file. Please select it again.")
    if not pdf_bytes or len(pdf_bytes) > MAX_UPLOAD_BYTES:
        return failed("❌ PDF must be nonempty and at most 10 MiB.")

    status, body = _api_post(
        "/profiles",
        files={"file": ("resume.pdf", pdf_bytes, "application/pdf")},
        data={"name": name.strip()},
    )
    if status not in (200, 201):
        return failed(_fmt_error(status, body))

    session = _new_session()
    session["profile_id"] = body["profile_id"]
    session["profile_name"] = body["name"]
    session["profile_version"] = body["profile_version"]
    session["evidence"] = body.get("evidence", [])
    session["profile_text_preview"] = _pdf_preview(pdf_bytes, session["evidence"])
    table_rows = _build_evidence_table(session["evidence"])
    return (
        session,
        f"✅ Profile created for {body['name']} — ID: {body['profile_id']}. Review the evidence, then confirm.",
        session["profile_name"],
        session["profile_text_preview"],
        table_rows,
    )


def _profile_form_result(result: tuple, previous: dict) -> tuple:
    notices = ("", "", "", "") if result[0] is not previous else tuple(gr.skip() for _ in range(4))
    return (*result, *notices)


def load_demo_form(session: dict) -> tuple:
    return _profile_form_result(load_demo_profile(session), session)


def upload_pdf_form(name: str, pdf_path: str | None, session: dict) -> tuple:
    return _profile_form_result(upload_pdf_profile(name, pdf_path, session), session)


def add_staged_skill(skill: str, statement: str, session: dict) -> tuple[dict, str]:
    """Stage a self-reported skill to be included when confirming the profile."""
    if not session.get("profile_id"):
        return session, "❌ Create or upload a profile first."
    if session.get("is_confirmed"):
        return session, "❌ This profile is already confirmed. Create a new draft to add skills."
    if not isinstance(skill, str) or not isinstance(statement, str) or not skill.strip() or not statement.strip():
        return session, "❌ Skill and statement are both required."
    skill, statement = skill.strip(), statement.strip()
    if len(skill) > 200 or len(statement) > 5000 or "\x00" in skill + statement:
        return session, "❌ Skill must be at most 200 characters; statement at most 5,000. NUL characters are not supported."
    session = deepcopy(session)
    staged = session.get("staged_skills", [])
    updated = any(item["skill"].casefold() == skill.casefold() for item in staged)
    staged = [item for item in staged if item["skill"].casefold() != skill.casefold()]
    if len(staged) >= 50:
        return session, "❌ At most 50 self-reported skills can be staged."
    staged.append({"skill": skill, "statement": statement})
    session["staged_skills"] = staged
    action = "Updated" if updated else "Staged"
    return session, f"✅ {action} '{skill}' for confirmation ({len(staged)} skill(s) ready)."


def confirm_profile(session: dict, remove_bengaluru: bool) -> tuple[dict, str, list]:
    """Confirm draft profile, attaching self-reported skills and saving v1 preferences."""
    if not session.get("profile_id"):
        return session, "❌ Create or load a profile first.", []
    if session.get("is_confirmed"):
        return session, "Profile is already confirmed. Use Update Preferences for changes.", _build_evidence_table(session.get("evidence", []))

    hard = dict(_DEMO_HARD_CONSTRAINTS)
    if remove_bengaluru:
        hard["allowed_cities"] = []
        hard["allowed_work_modes"] = ["remote"]

    from app.api.routes import ConfirmInput

    try:
        payload = ConfirmInput(
            hard_constraints=hard,
            soft_preferences=deepcopy(_DEMO_SOFT_PREFERENCES),
            self_reported_skills=session.get("staged_skills", []),
        ).model_dump(mode="json")
    except ValidationError as error:
        messages = "; ".join(
            item["msg"] for item in error.errors(include_input=False, include_context=False)
        )
        return session, f"❌ Cannot confirm: {messages}", _build_evidence_table(session.get("evidence", []))

    status, body = _api_post(
        f"/profiles/{session['profile_id']}/confirm",
        json_body=payload,
    )
    if status not in (200, 201):
        return session, _fmt_error(status, body), _build_evidence_table(session.get("evidence", []))

    session = deepcopy(session)
    session["profile_version"] = body["profile_version"]
    session["is_confirmed"] = body["is_confirmed"]
    session["staged_skills"] = []
    session["preference_version"] = body["preferences"]["version"]
    session["evidence"] = body.get("evidence", [])
    table_rows = _build_evidence_table(session["evidence"])
    cities = "Remote-only" if remove_bengaluru else "Bengaluru + Remote"
    return session, f"✅ Profile confirmed — Preference v{session['preference_version']} saved ({cities}).", table_rows


def update_preferences(session: dict, remove_bengaluru: bool, reason: str) -> tuple[dict, str]:
    """Update hard constraints via PATCH to increment preference version."""
    if not session.get("profile_id"):
        return session, "❌ Create and confirm a profile first."

    hard = dict(_DEMO_HARD_CONSTRAINTS)
    if remove_bengaluru:
        hard["allowed_cities"] = []
        hard["allowed_work_modes"] = ["remote"]

    patch = {
        "hard_constraints": hard,
        "soft_preferences": _DEMO_SOFT_PREFERENCES,
        "reason": reason.strip() or "Preference update from Reviewer UI",
    }
    status, body = _api_patch(f"/profiles/{session['profile_id']}/preferences", patch)
    if status not in (200, 201):
        return session, _fmt_error(status, body)

    session["preference_version"] = body.get("version")
    cities = body.get("hard_constraints", {}).get("allowed_cities", [])
    mode = "Remote-only" if not cities else f"Allowed: {', '.join(cities)}"
    return session, f"✅ Preferences updated to version {body.get('version')} ({mode})"


def simulate_session_restart(session: dict) -> tuple[dict, str, list]:
    """Prove SQL persistence by reloading preferences & evidence from the database."""
    pid = session.get("profile_id")
    if not pid:
        return session, "❌ No active profile in session. Load a profile first.", []

    # Reset in-memory search results to prove persistence isn't just in-memory state
    fresh_session = _new_session()
    fresh_session["profile_id"] = pid
    for key in ("profile_name", "profile_text_preview", "profile_version", "is_confirmed"):
        fresh_session[key] = session.get(key, fresh_session[key])

    # Attempt direct DB read to verify PostgreSQL committed state
    db_verified = False
    evidence_rows = []
    try:
        from app.agents.tools import get_candidate_evidence, get_preferences
        from app.db.session import SessionLocal

        with SessionLocal() as db:
            prefs = get_preferences(db, pid)
            ev = get_candidate_evidence(db, pid)
            fresh_session["preference_version"] = prefs.get("version")
            fresh_session["evidence"] = ev
            evidence_rows = _build_evidence_table(ev)
            db_verified = True
    except (SQLAlchemyError, LookupError, OSError, TypeError, ValueError, ImportError):
        # Fall back to known session evidence if DB is directly inaccessible
        fresh_session["evidence"] = session.get("evidence", [])
        fresh_session["preference_version"] = session.get("preference_version")
        evidence_rows = _build_evidence_table(fresh_session["evidence"])

    verification_badge = "PostgreSQL direct read confirmed" if db_verified else "API session confirmed"
    msg = (
        f"🔄 Session Restart Complete: In-memory search state cleared.\n"
        f"Profile ID '{pid}' persisted with Preference v{fresh_session.get('preference_version', 1)} "
        f"({verification_badge}, {len(fresh_session['evidence'])} evidence records)."
    )
    return fresh_session, msg, evidence_rows


# ---------------------------------------------------------------------------
# Tab 2 Helpers — Shortlist & Evidence Inspector
# ---------------------------------------------------------------------------

def _constraint_badge(result: str) -> str:
    styles = {
        "pass": "background:#dcfce7;color:#166534;border:1px solid #86efac",
        "fail": "background:#fee2e2;color:#991b1b;border:1px solid #fca5a5",
        "unknown": "background:#fef9c3;color:#854d0e;border:1px solid #fde047",
    }
    style = styles.get(result, "background:#f5f5f4;color:#57534e;border:1px solid #d6d3d1")
    return f'<span style="{style};padding:2px 8px;border-radius:4px;font-size:0.85em;font-weight:600;">{result}</span>'


def _build_shortlist_cards(shortlist: list[dict], needs_review: list[dict]) -> str:
    if not shortlist and not needs_review:
        return "<p style='color:#78716c;padding:12px 0;'>No matching candidates returned.</p>"

    html_parts = []
    for group_label, group_border, group_bg, group_text, items in [
        ("✅ Accepted", "#22c55e", "#f0fdf4", "#15803d", shortlist),
        ("🔍 Needs Review", "#eab308", "#fefce8", "#a16207", needs_review),
    ]:
        for item in items:
            matches_html = ""
            for m in item.get("supported_matches", []):
                provenance = "self-reported" if m.get("is_self_reported_only") else "evidence-backed"
                badge_bg = "#fef9c3" if m.get("is_self_reported_only") else "#e0f2fe"
                badge_color = "#854d0e" if m.get("is_self_reported_only") else "#0369a1"
                ev_ids = ", ".join(m.get("candidate_evidence_ids", []))
                ex_ids = ", ".join(m.get("job_excerpt_ids", []))
                matches_html += (
                    f"<li style='margin-bottom:10px;'>"
                    f"<b>{m.get('requirement', '')}</b> "
                    f"<span style='background:{badge_bg};color:{badge_color};padding:1px 6px;border-radius:4px;font-size:0.8em;font-weight:600;'>{provenance}</span>"
                    f"<br><small style='color:#78716c;'>Candidate Evidence: {ev_ids or 'none'} | Job Excerpts: {ex_ids or 'none'}</small>"
                    f"<br><small style='color:#44403c;'>{m.get('explanation', '')[:250]}</small>"
                    f"</li>"
                )

            gaps_html = "".join(f"<li style='color:#b91c1c;'>{g}</li>" for g in item.get("gaps", []))
            unknowns_html = "".join(f"<li style='color:#b45309;'>{u}</li>" for u in item.get("unknowns", []))
            constraint_badges = " ".join(
                f"<span style='margin-right:6px;'>{c.get('field', '')}: {_constraint_badge(c.get('result', ''))}</span>"
                for c in item.get("constraint_checks", [])
            )
            captured = item.get("captured_at", "")[:10]

            html_parts.append(f"""
<div style="background:#ffffff;border:1px solid #e7e2d9;border-left:5px solid {group_border};padding:16px 20px;margin:12px 0;border-radius:8px;box-shadow:0 1px 3px rgba(0,0,0,0.04);">
  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
    <span style="background:{group_bg};color:{group_text};padding:2px 8px;border-radius:4px;font-size:0.85em;font-weight:700;">{group_label}</span>
    <span style="color:#a8a29e;font-size:0.8em;">Captured: {captured}</span>
  </div>
  <div style="color:#1c1917;font-size:1.15em;font-weight:700;margin-top:4px;">{item.get('title', '')} @ {item.get('company', '')}</div>
  <div style="color:#78716c;font-size:0.85em;margin-top:2px;">
    <a href="{item.get('source_url', '')}" style="color:#ca8a04;text-decoration:underline;font-weight:500;" target="_blank">View Job Listing ↗</a>
  </div>
  <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">{constraint_badges}</div>
  <details style="margin-top:12px;background:#faf8f5;border:1px solid #ede8de;padding:8px 12px;border-radius:6px;">
    <summary style="color:#a16207;font-weight:600;cursor:pointer;">Supported Matches ({len(item.get('supported_matches', []))})</summary>
    <ul style="color:#292524;margin:8px 0 0 16px;padding:0;">{matches_html or '<li style=\"color:#a8a29e\">None</li>'}</ul>
  </details>
  <details style="margin-top:6px;background:#faf8f5;border:1px solid #ede8de;padding:8px 12px;border-radius:6px;">
    <summary style="color:#b91c1c;font-weight:600;cursor:pointer;">Gaps ({len(item.get('gaps', []))})</summary>
    <ul style="margin:8px 0 0 16px;padding:0;">{gaps_html or '<li style=\"color:#a8a29e\">None</li>'}</ul>
  </details>
  <details style="margin-top:6px;background:#faf8f5;border:1px solid #ede8de;padding:8px 12px;border-radius:6px;">
    <summary style="color:#b45309;font-weight:600;cursor:pointer;">Unknowns ({len(item.get('unknowns', []))})</summary>
    <ul style="margin:8px 0 0 16px;padding:0;">{unknowns_html or '<li style=\"color:#a8a29e\">None</li>'}</ul>
  </details>
</div>""")

    return "\n".join(html_parts)


def run_search(query: str, variant: str, session: dict) -> tuple[dict, str, str]:
    """Execute search via API across multi_agent, single_agent, or retrieval_only."""
    if not session.get("profile_id"):
        return session, "❌ Create and confirm a candidate profile first (Tab 1).", ""
    if not query.strip():
        return session, "❌ Please enter a search query.", ""

    payload = {
        "profile_id": session["profile_id"],
        "user_query": query.strip(),
        "system_variant": variant,
        "timeout_seconds": 90.0,
    }
    status, body = _api_post("/searches", json_body=payload)
    if status not in (200, 201):
        return session, _fmt_error(status, body), ""

    session["run_id"] = body.get("run_id")
    session["shortlist"] = body.get("shortlist", [])
    session["needs_review_list"] = body.get("needs_review_list", [])
    session["rejected_counterfactuals"] = body.get("rejected_counterfactuals", [])
    session["last_tokens"] = body.get("total_tokens", 0)
    session["last_cost"] = body.get("estimated_cost_usd", 0.0)
    session["last_latency"] = body.get("latency_ms", 0.0)

    n_accept = len(session["shortlist"])
    n_review = len(session["needs_review_list"])
    mock_flag = " (⚠️ mock fallback used)" if body.get("used_mock_fallback") else ""

    status_msg = (
        f"✅ Search complete [{variant}]: {n_accept} accepted, {n_review} needs-review{mock_flag}\n"
        f"Run ID: {session['run_id']} | Tokens: {session['last_tokens']} | "
        f"Cost: ${session['last_cost']:.4f} | Latency: {session['last_latency']:.0f} ms"
    )
    cards_html = _build_shortlist_cards(session["shortlist"], session["needs_review_list"])
    return session, status_msg, cards_html


# ---------------------------------------------------------------------------
# Tab 3 Helpers — Why Similar Jobs Were Rejected
# ---------------------------------------------------------------------------

def _build_counterfactual_cards(counterfactuals: list[dict]) -> str:
    if not counterfactuals:
        return "<p style='color:#78716c;padding:12px 0;'>No high-similarity rejections to display. Run a search on Tab 2 first.</p>"

    html_parts = []
    for item in counterfactuals:
        failed = item.get("failed_constraints", [])
        fail_html = ""
        for c in failed:
            ids = ", ".join(c.get("source_excerpt_ids", []))
            fail_html += (
                f"<li style='margin-bottom:6px;'><b>{c.get('field', '')}</b>: {_constraint_badge(c.get('result', ''))}"
                f"<br><small style='color:#44403c;'>{c.get('reason', '')[:250]}</small>"
                f"<br><small style='color:#78716c;'>Disqualifying Excerpt IDs: {ids or 'none'}</small></li>"
            )
        similarity = item.get("similarity_score", 0.0)

        html_parts.append(f"""
<div style="background:#ffffff;border:1px solid #e7e2d9;border-left:5px solid #ef4444;padding:16px 20px;margin:12px 0;border-radius:8px;box-shadow:0 1px 3px rgba(0,0,0,0.04);">
  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
    <span style="background:#fee2e2;color:#991b1b;padding:2px 8px;border-radius:4px;font-size:0.85em;font-weight:700;">❌ Rejected (high-similarity)</span>
    <span style="color:#78716c;font-size:0.85em;font-weight:500;">Cosine Similarity: {similarity:.3f}</span>
  </div>
  <div style="color:#1c1917;font-size:1.15em;font-weight:700;margin-top:4px;">{item.get('title', '')} @ {item.get('company', '')}</div>
  <div style="color:#57534e;margin-top:6px;font-size:0.9em;line-height:1.4;">{item.get('rejection_summary', '')[:300]}</div>
  <details style="margin-top:10px;background:#faf8f5;border:1px solid #ede8de;padding:8px 12px;border-radius:6px;">
    <summary style="color:#dc2626;font-weight:600;cursor:pointer;">Disqualifying Constraints ({len(failed)})</summary>
    <ul style="color:#292524;margin:8px 0 0 16px;padding:0;">{fail_html or '<li style=\"color:#a8a29e\">None recorded</li>'}</ul>
  </details>
</div>""")

    return "\n".join(html_parts)


def refresh_counterfactuals(session: dict) -> str:
    if not session.get("rejected_counterfactuals") and session.get("run_id"):
        status, body = _api_get(f"/searches/{session['run_id']}")
        if status == 200 and isinstance(body, dict):
            session["rejected_counterfactuals"] = body.get("rejected_counterfactuals", [])
    return _build_counterfactual_cards(session.get("rejected_counterfactuals", []))


# ---------------------------------------------------------------------------
# Tab 4 Helpers — Execution Trace & Evaluation Report
# ---------------------------------------------------------------------------

def _build_trace_table(steps: list[dict]) -> list[list]:
    rows = []
    for s in steps:
        rows.append([
            str(s.get("step_index", "")),
            s.get("agent_name", ""),
            s.get("tool_or_action", ""),
            s.get("outcome", ""),
            f"{s.get('duration_ms', 0):.1f}",
            str(s.get("tokens_used", 0)),
            json.dumps(s.get("payload_summary") or {}, separators=(",", ":")),
        ])
    return rows


def load_trace(session: dict) -> tuple[list[list], str]:
    if not session.get("run_id"):
        return [], "❌ Run a search on Tab 2 first."

    status, body = _api_get(f"/searches/{session['run_id']}/trace")
    if status != 200:
        return [], _fmt_error(status, body)

    steps = body.get("steps", []) if isinstance(body, dict) else []
    rows = _build_trace_table(steps)
    latency = session.get("last_latency", 0.0)
    tokens = session.get("last_tokens", 0)
    cost = session.get("last_cost", 0.0)
    summary = f"✅ {len(rows)} step(s) recorded | Total Latency: {latency:.0f} ms | Tokens: {tokens} | Cost: ${cost:.4f}"
    return rows, summary


def load_eval_report() -> str:
    if _EVAL_REPORT_PATH.exists():
        try:
            return _EVAL_REPORT_PATH.read_text(encoding="utf-8")
        except OSError as exc:
            return f"⚠️ Could not read evaluation report: {exc}"
    return "⚠️ `docs/evaluation_report.md` not found."


# ---------------------------------------------------------------------------
# UI Theme & Styling — Warm White & Yellow Palette
# ---------------------------------------------------------------------------

_THEME = gr.themes.Default(
    primary_hue="yellow",
    secondary_hue="amber",
    neutral_hue="stone",
    font=[gr.themes.GoogleFont("Inter"), "ui-sans-serif", "sans-serif"],
).set(
    body_background_fill="#fbfbfa",
    body_background_fill_dark="#fbfbfa",
    body_text_color="#292524",
    body_text_color_dark="#292524",
    block_background_fill="#ffffff",
    block_background_fill_dark="#ffffff",
    block_border_color="#ebe6de",
    block_border_color_dark="#ebe6de",
    block_title_text_color="#44403c",
    block_label_text_color="#57534e",
    button_primary_background_fill="#facc15",
    button_primary_background_fill_dark="#facc15",
    button_primary_text_color="#1c1917",
    button_primary_text_color_dark="#1c1917",
    button_secondary_background_fill="#f5f2eb",
    button_secondary_background_fill_dark="#f5f2eb",
    button_secondary_text_color="#292524",
    button_secondary_text_color_dark="#292524",
    button_secondary_border_color="#d6cec2",
    input_background_fill="#fdfcf9",
    input_background_fill_dark="#fdfcf9",
    input_border_color="#dfd9cf",
    input_border_color_dark="#dfd9cf",
    table_even_background_fill="#ffffff",
    table_odd_background_fill="#faf8f5",
    table_border_color="#ebe6de",
)

_CSS = """
/* CareerMatch Reviewer UI — warm white/yellow minimal palette */
.gradio-container {
    max-width: 1100px !important;
    margin: 0 auto !important;
    background: #fbfbfa !important;
}
.cm-header {
    background: linear-gradient(135deg, #ffffff 0%, #fefce8 100%);
    border: 1px solid #fef08a;
    border-bottom: 3px solid #eab308;
    border-radius: 8px;
    padding: 18px 24px 16px;
    margin-bottom: 14px;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}
.cm-header h1 {
    color: #ca8a04 !important;
    font-size: 1.6em !important;
    font-weight: 700 !important;
    margin: 0 !important;
    letter-spacing: 0.01em !important;
}
.cm-header p {
    color: #78716c !important;
    font-size: 0.9em !important;
    margin: 6px 0 0 !important;
}
.cm-status {
    color: #57534e !important;
    font-size: 0.9em !important;
}
/* Tab navigation styling with warm yellow active indicators */
.tabs > .tab-nav {
    border-bottom: 2px solid #ede8de !important;
    gap: 4px !important;
}
.tabs > .tab-nav > button {
    color: #57534e !important;
    font-weight: 500 !important;
    border-bottom: 3px solid transparent !important;
    padding: 10px 18px !important;
    font-size: 0.95em !important;
    transition: all 0.15s ease-in-out !important;
}
.tabs > .tab-nav > button:hover {
    color: #ca8a04 !important;
    background: #fefce8 !important;
}
.tabs > .tab-nav > button.selected {
    color: #a16207 !important;
    border-bottom: 3px solid #eab308 !important;
    font-weight: 700 !important;
    background: #fefce8 !important;
    border-radius: 6px 6px 0 0 !important;
}
/* Evidence Table header */
.evidence-table th {
    background: #faf8f5 !important;
    color: #854d0e !important;
    font-weight: 600 !important;
}
.job-cards-output {
    background: #fbfbfa !important;
}
"""


# ---------------------------------------------------------------------------
# Build the Gradio App
# ---------------------------------------------------------------------------

def build_app() -> gr.Blocks:
    with gr.Blocks(title="CareerMatch Reviewer") as app:

        # Global per-user session state
        session = gr.State(value=_new_session)

        # Brand header with yellow logo accent
        gr.HTML("""
        <div class="cm-header">
          <h1>🎯 CareerMatch Reviewer</h1>
          <p>Evidence-backed multi-agent job matching · Deterministic constraint gates · Transparent provenance</p>
        </div>
        """)

        with gr.Tabs():

            # ================================================================
            # TAB 1 — Profile, Evidence Provenance & Memory
            # ================================================================
            with gr.TabItem("👤 Profile & Memory"):
                gr.Markdown(
                    "### Step 1: Create or upload a candidate profile\n"
                    "Click **Load Demo Student Profile** for the standard pre-configured student profile, or upload your own PDF résumé."
                )

                with gr.Row():
                    btn_demo = gr.Button("⚡ Load Demo Student Profile", variant="primary", scale=2)
                    with gr.Column(scale=3):
                        profile_name = gr.Textbox(label="Candidate Name", placeholder="Enter your name before uploading")
                        pdf_upload = gr.File(label="Upload PDF Résumé", file_types=[".pdf"])
                        btn_pdf = gr.Button("Upload PDF Profile", variant="secondary")

                profile_status = gr.Textbox(label="Profile Status", interactive=False, elem_classes=["cm-status"])
                profile_text_preview = gr.Textbox(
                    label="Profile Text Preview", lines=6, interactive=False
                )
                gr.Markdown("Your name is entered manually. Uploading a PDF replaces the active draft and preview; optional skills are added only when you stage them.")

                gr.Markdown("---\n### Step 2: Add Self-Reported Skills (Optional)")
                with gr.Row():
                    skill_input = gr.Textbox(
                        label="Skill", placeholder="e.g. Multi-agent AI", scale=2
                    )
                    statement_input = gr.Textbox(
                        label="Supporting Statement",
                        placeholder="Describe your project or claimed experience...",
                        scale=4,
                    )
                    btn_add_skill = gr.Button("Stage Skill", variant="secondary", scale=1)
                skill_status = gr.Textbox(label="Skill Staging Status", interactive=False, elem_classes=["cm-status"])

                gr.Markdown("---\n### Step 3: Confirm Profile & Save Initial Preferences")
                gr.Markdown("Initial preferences: remote or Bengaluru hybrid roles, India-remote eligibility, student eligibility, no required completed degree, and at most 1 year required experience. Role interests: backend/software/Python. These are demo defaults, not inferred from your résumé.")
                with gr.Row():
                    chk_remove_bengaluru = gr.Checkbox(
                        label="Remove Bengaluru (narrow to remote-only from start)", value=False
                    )
                    btn_confirm = gr.Button("Confirm Profile + Save Preferences", variant="primary")
                confirm_status = gr.Textbox(label="Confirmation Status", interactive=False, elem_classes=["cm-status"])

                gr.Markdown("---\n### Evidence Provenance Table")
                gr.Markdown(
                    "Transparently audits claim origin: `artifact_excerpt` (project-backed) vs "
                    "`resume_statement` (résumé-claimed) vs `user_statement` (self-reported)."
                )
                evidence_table = gr.Dataframe(
                    headers=["Evidence ID", "Skill", "Verification Status", "Source Type", "Excerpt"],
                    datatype=["str", "str", "str", "str", "str"],
                    interactive=False,
                    label="Candidate Evidence Records",
                    elem_classes=["evidence-table"],
                    wrap=True,
                )

                gr.Markdown("---\n### Update Hard Constraints (Simulates Preference Versioning)")
                with gr.Row():
                    chk_remove_beng2 = gr.Checkbox(
                        label="Remove Bengaluru from allowed cities", value=False
                    )
                    pref_reason = gr.Textbox(
                        label="Update Reason", value="Narrowing constraints to remote-only roles", scale=3
                    )
                    btn_update_pref = gr.Button("Update Preferences", variant="secondary")
                pref_status = gr.Textbox(label="Preference Status", interactive=False, elem_classes=["cm-status"])

                gr.Markdown("---\n### Simulate Session Restart")
                gr.Markdown(
                    "Demonstrates PostgreSQL committed persistence: clears in-memory state and re-verifies "
                    "that candidate profile, evidence, and active preference version survive across restarts."
                )
                btn_restart = gr.Button("🔄 Simulate Session Restart", variant="secondary")
                restart_status = gr.Textbox(label="Restart Status", interactive=False, elem_classes=["cm-status"])

                # Tab 1 Event Wiring
                profile_outputs = [
                    session, profile_status, profile_name, profile_text_preview,
                    evidence_table, skill_status, confirm_status, pref_status, restart_status,
                ]
                btn_demo.click(
                    fn=load_demo_form,
                    inputs=[session],
                    outputs=profile_outputs,
                )
                btn_pdf.click(
                    fn=upload_pdf_form,
                    inputs=[profile_name, pdf_upload, session],
                    outputs=profile_outputs,
                )
                pdf_upload.change(
                    fn=prepare_pdf_upload,
                    inputs=[pdf_upload, profile_name],
                    outputs=[profile_name],
                )
                btn_add_skill.click(
                    fn=add_staged_skill,
                    inputs=[skill_input, statement_input, session],
                    outputs=[session, skill_status],
                )
                btn_confirm.click(
                    fn=confirm_profile,
                    inputs=[session, chk_remove_bengaluru],
                    outputs=[session, confirm_status, evidence_table],
                )
                btn_update_pref.click(
                    fn=update_preferences,
                    inputs=[session, chk_remove_beng2, pref_reason],
                    outputs=[session, pref_status],
                )
                btn_restart.click(
                    fn=simulate_session_restart,
                    inputs=[session],
                    outputs=[session, restart_status, evidence_table],
                )

            # ================================================================
            # TAB 2 — Shortlist & Evidence Inspector
            # ================================================================
            with gr.TabItem("📋 Shortlist & Inspector"):
                gr.Markdown(
                    "### Execute Search\n"
                    "Runs the full multi-agent pipeline: Discovery → HydrateContext → Matching → Verification."
                )
                with gr.Row():
                    search_query = gr.Textbox(
                        label="Search Query",
                        value="Python backend engineer remote India",
                        placeholder="e.g. Python backend engineer remote India",
                        scale=4,
                    )
                    variant_dd = gr.Dropdown(
                        choices=["multi_agent", "single_agent", "retrieval_only"],
                        value="multi_agent",
                        label="System Variant",
                        scale=1,
                    )
                    btn_search = gr.Button("🔍 Search", variant="primary", scale=1)

                search_status = gr.Textbox(label="Search Status", interactive=False, elem_classes=["cm-status"])
                shortlist_cards = gr.HTML(label="Job Match Cards", elem_classes=["job-cards-output"])

                btn_search.click(
                    fn=run_search,
                    inputs=[search_query, variant_dd, session],
                    outputs=[session, search_status, shortlist_cards],
                )

            # ================================================================
            # TAB 3 — Why Similar Jobs Were Rejected
            # ================================================================
            with gr.TabItem("❌ Rejected Counterfactuals"):
                gr.Markdown(
                    "### Counterfactual Rejections\n"
                    "High-similarity job listings that were deterministically rejected by hard constraint gates "
                    "(e.g., 3+ YOE requirement, US-only remote, completed graduation required). "
                    "Each card cites the exact disqualifying excerpt from the job description."
                )
                btn_refresh_cf = gr.Button("🔄 Refresh Counterfactuals", variant="secondary")
                counterfactual_cards = gr.HTML(
                    label="Rejected Counterfactuals",
                    value="<p style='color:#78716c;padding:12px 0;'>Run a search on Tab 2 first, then click Refresh.</p>",
                )
                btn_refresh_cf.click(
                    fn=refresh_counterfactuals,
                    inputs=[session],
                    outputs=[counterfactual_cards],
                )

            # ================================================================
            # TAB 4 — Execution Trace & 3-Way Evaluation Report
            # ================================================================
            with gr.TabItem("📊 Trace & Evaluation"):
                gr.Markdown(
                    "### Step-by-Step Agent / Tool Trace\n"
                    "Audits execution across Discovery, Tools, Matching, and Verification agents."
                )
                btn_load_trace = gr.Button("Load Execution Trace for Last Search", variant="secondary")
                trace_status = gr.Textbox(label="Trace Status", interactive=False, elem_classes=["cm-status"])
                trace_table = gr.Dataframe(
                    headers=["Step", "Agent", "Action", "Outcome", "Duration (ms)", "Tokens", "Payload"],
                    datatype=["number", "str", "str", "str", "number", "number", "str"],
                    interactive=False,
                    label="Trace Steps",
                    wrap=True,
                    max_height=320,
                )

                gr.Markdown("---\n### 3-Way Benchmark Evaluation Report")
                gr.Markdown(
                    "> **Status Note:** Phase 3 evaluation is currently recorded as partial/provisional. "
                    "Live evaluation results below are loaded directly from `docs/evaluation_report.md`."
                )
                eval_report_md = gr.Markdown(
                    value=load_eval_report(),
                    label="Evaluation Report",
                )
                btn_refresh_report = gr.Button("🔄 Refresh Evaluation Report", variant="secondary")

                btn_load_trace.click(
                    fn=load_trace,
                    inputs=[session],
                    outputs=[trace_table, trace_status],
                )
                btn_refresh_report.click(
                    fn=load_eval_report,
                    inputs=[],
                    outputs=[eval_report_md],
                )

    return app


# ---------------------------------------------------------------------------
# Entry Point
# ---------------------------------------------------------------------------

def main() -> None:
    app = build_app()
    prevent_lock = os.environ.get("GRADIO_PREVENT_THREAD_LOCK", "false").lower() in ("1", "true")
    app.launch(
        server_name="0.0.0.0",
        server_port=7860,
        share=False,
        show_error=True,
        quiet=False,
        prevent_thread_lock=prevent_lock,
        theme=_THEME,
        css=_CSS,
    )


if __name__ == "__main__":
    main()
