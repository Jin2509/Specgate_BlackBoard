-- Lets a sender edit or delete a channel message; a deleted row stays so its seq is never reused.

ALTER TABLE ws_messages
    ADD COLUMN IF NOT EXISTS edited_at  timestamptz,
    ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
