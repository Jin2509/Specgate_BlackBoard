-- Turns ideas into posts: no proposal column, editable and threaded comments, reopening history and read marks.

UPDATE ws_board_items SET status = 'discussing' WHERE status = 'proposed';

-- The backend creates ws_comments itself at start-up, so a new database may not have it yet.
ALTER TABLE IF EXISTS ws_comments
    ADD COLUMN IF NOT EXISTS parent_id  integer,
    ADD COLUMN IF NOT EXISTS edited_at  timestamptz,
    ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE TABLE IF NOT EXISTS ws_idea_reopenings (
    id                  serial      PRIMARY KEY,
    workspace_id        varchar     NOT NULL REFERENCES ws_workspaces (id),
    item_id             varchar     NOT NULL REFERENCES ws_board_items (id),
    previous_status     varchar     NOT NULL CHECK (previous_status IN ('decided', 'rejected')),
    previous_reason     text,
    previous_decided_by varchar,
    previous_decided_at timestamptz,
    reason              text        NOT NULL,
    reopened_by         varchar     NOT NULL,
    at                  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_ws_idea_reopenings_workspace_id ON ws_idea_reopenings (workspace_id);
CREATE INDEX IF NOT EXISTS ix_ws_idea_reopenings_item_id ON ws_idea_reopenings (item_id);

CREATE TABLE IF NOT EXISTS ws_idea_reads (
    item_id         varchar NOT NULL REFERENCES ws_board_items (id),
    user_id         varchar NOT NULL REFERENCES ws_users (id),
    last_comment_id integer NOT NULL,
    PRIMARY KEY (item_id, user_id)
);

ALTER TABLE ws_idea_reopenings ENABLE ROW LEVEL SECURITY;
ALTER TABLE ws_idea_reads ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON public.ws_idea_reopenings, public.ws_idea_reads FROM anon, authenticated;
    END IF;
END $$;
