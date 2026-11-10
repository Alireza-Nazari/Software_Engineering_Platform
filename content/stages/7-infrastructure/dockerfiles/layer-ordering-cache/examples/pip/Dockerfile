# syntax=docker/dockerfile:1
FROM python:3.13-slim-trixie
WORKDIR /app
RUN python -m pip install --no-cache-dir pip==26.3
COPY requirements.txt .
RUN --mount=type=cache,id=lesson-pip,target=/root/.cache/pip \
    python -m pip install -r requirements.txt
COPY app.py .
USER 10001:10001
CMD ["python", "app.py"]
