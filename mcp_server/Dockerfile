# Builds the MCP server image (Streamable HTTP on port 8080).
# syntax=docker/dockerfile:1

FROM python:3.14-slim

WORKDIR /app
COPY pyproject.toml ./
COPY app ./app
RUN --mount=type=cache,target=/root/.cache/pip pip install --default-timeout=300 --retries=10 .

RUN useradd --create-home --uid 10001 app
USER app

ENV PYTHONUTF8=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

EXPOSE 8080
# Behind Caddy the TLS hop ends at the proxy, so uvicorn must trust the forwarded headers or redirects come back as http.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080", "--proxy-headers", "--forwarded-allow-ips", "*"]
