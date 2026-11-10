# syntax=docker/dockerfile:1
FROM ghcr.io/astral-sh/uv:0.13.7-python3.13-trixie-slim
WORKDIR /app
ENV UV_LINK_MODE=copy
ENV UV_PYTHON_DOWNLOADS=never
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,id=lesson-uv,target=/root/.cache/uv \
    uv sync --locked --no-dev --no-install-project
COPY app.py .
USER 10001:10001
CMD ["/app/.venv/bin/python", "app.py"]
