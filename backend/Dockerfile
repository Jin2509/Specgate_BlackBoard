# syntax=docker/dockerfile:1
# Builds the SpecGate Workspace backend image (FastAPI + SQLite on the /data volume).

FROM python:3.14-slim AS base

WORKDIR /app
COPY pyproject.toml README.md ./
COPY app ./app
RUN --mount=type=cache,target=/root/.cache/pip pip install --default-timeout=300 --retries=10 .

# Also built on its own by deploy/unit-test.sh, to run the cases of one function on the server.
FROM base AS test-runner
RUN --mount=type=cache,target=/root/.cache/pip pip install --default-timeout=300 --retries=10 "pytest>=8.0"
COPY tests ./tests

# The unit cases run on the Python and the packages that will serve; a failure stops the build and the deploy.
FROM test-runner AS unit-test
RUN pytest -q -p no:cacheprovider tests/lab2_unit_cases && touch /unit-tests-passed

FROM base
# Docker skips a stage nothing depends on, so the image takes the marker file from the test stage.
COPY --from=unit-test /unit-tests-passed /unit-tests-passed

RUN useradd --create-home --uid 10001 app \
    && mkdir -p /data \
    && chown -R app:app /data
USER app

ENV PYTHONUTF8=1 \
    PYTHONUNBUFFERED=1 \
    DATABASE_URL=sqlite:////data/specgate.db

# The SQLite file lives here so it survives a rebuild.
VOLUME ["/data"]
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
