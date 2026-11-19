# syntax=docker/dockerfile:1
FROM python:3.12-slim AS base

# Install uv binary from the official image
COPY --from=ghcr.io/astral-sh/uv:0.5.21 /uv /uvx /bin/

# Environment configuration
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    PATH="/app/.venv/bin:$PATH"

WORKDIR /app

# Cache dependency installation layer before copying application code
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

# Copy application source, data fixtures, scripts, and documentation
COPY app/ ./app/
COPY data/ ./data/
COPY scripts/ ./scripts/
COPY docs/ ./docs/
COPY README.md ./

# Final project synchronization
RUN uv sync --frozen --no-dev

# Expose FastAPI backend (8000) and Gradio Reviewer UI (7860)
EXPOSE 8000 7860

# Default entrypoint: launch FastAPI service
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
