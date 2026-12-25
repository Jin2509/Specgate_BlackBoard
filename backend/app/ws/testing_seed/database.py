# Copies the target database aside and later adds only the rows the seed story created.
from datetime import datetime, timezone

from sqlalchemy import Integer, Table, insert, inspect, select, text
from sqlalchemy.engine import Connection, Engine, make_url

from app.config import settings
from app.db import Base
from app.ws.migrate import add_missing_columns

# Accounts and credentials are only read: whatever the story does to them stays in the temporary copy.
PROTECTED_TABLES = {"ws_users", "ws_oauth_accounts", "ws_provider_keys", "ws_api_tokens", "ws_email_codes"}

RowKeys = dict[str, set[tuple]]


def describe_target() -> str:
    """"host/database" for a server, the file path for SQLite; never the credentials."""
    url = make_url(settings.database_url)
    return str(url.database) if url.drivername.startswith("sqlite") else f"{url.host}/{url.database}"


def _tables() -> list[Table]:
    return [table for table in Base.metadata.sorted_tables if table.name.startswith("ws_")]


def check_schema(engine: Engine) -> None:
    """SQLite is brought up to date as the backend does at start-up. A server must already have its schema: creating
    tables here would skip their constraints and row level security."""
    if engine.dialect.name == "sqlite":
        Base.metadata.create_all(engine)
        add_missing_columns(engine)
        return
    inspector = inspect(engine)
    existing = set(inspector.get_table_names())
    missing = [table.name for table in _tables() if table.name not in existing]
    for table in _tables():
        if table.name in existing:
            have = {column["name"] for column in inspector.get_columns(table.name)}
            missing += [f"{table.name}.{column.name}" for column in table.columns if column.name not in have]
    if missing:
        raise SystemExit("Apply supabase/migrations and start the backend once against this database, then run "
                         f"20261218020000_enable_remaining_rls.sql again. Missing: {', '.join(missing)}")


def _in_utc(value: object) -> object:
    """SQLite drops the zone, so every moment is written as UTC on both sides."""
    if not isinstance(value, datetime):
        return value
    return value.replace(tzinfo=timezone.utc) if value.tzinfo is None else value.astimezone(timezone.utc)


def _rows(connection: Connection, table: Table) -> list[dict]:
    return [{key: _in_utc(value) for key, value in row._mapping.items()} for row in connection.execute(select(table))]


def _key(table: Table, row: dict) -> tuple:
    return tuple(row[column.name] for column in table.primary_key.columns)


def copy_rows(source: Engine, scratch: Engine) -> RowKeys:
    """Copies every ws_ row into an empty scratch database and returns the keys that existed."""
    known: RowKeys = {}
    with source.connect() as reader, scratch.begin() as writer:
        for table in _tables():
            rows = _rows(reader, table)
            known[table.name] = {_key(table, row) for row in rows}
            if rows:
                writer.execute(insert(table), rows)
    return known


def _restart_sequences(connection: Connection) -> None:
    """Rows were added with their ids, so each counter has to start after the highest one."""
    for table in _tables():
        key = list(table.primary_key.columns)
        if len(key) == 1 and isinstance(key[0].type, Integer):
            connection.execute(text(
                f"SELECT setval(pg_get_serial_sequence('{table.name}', '{key[0].name}'), "
                f"COALESCE(MAX({key[0].name}), 0) + 1, false) FROM {table.name}"))


def add_new_rows(scratch: Engine, target: Engine, known: RowKeys) -> dict[str, int]:
    """Inserts, in one transaction, the rows the story created. Nothing that was there is updated or deleted."""
    added = {}
    with scratch.connect() as reader, target.begin() as writer:
        for table in _tables():
            if table.name in PROTECTED_TABLES:
                continue
            rows = [row for row in _rows(reader, table) if _key(table, row) not in known[table.name]]
            if rows:
                writer.execute(insert(table), rows)
                added[table.name] = len(rows)
        if target.dialect.name == "postgresql":
            _restart_sequences(writer)
    return added
