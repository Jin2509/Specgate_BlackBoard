-- Lets a task wait in "Cần làm": the first schema only allowed 'doing' and 'done', so creating a task failed.

ALTER TABLE ws_tasks DROP CONSTRAINT IF EXISTS ws_tasks_status_check;
ALTER TABLE ws_tasks ADD CONSTRAINT ws_tasks_status_check CHECK (status IN ('todo', 'doing', 'done'));
ALTER TABLE ws_tasks ALTER COLUMN status SET DEFAULT 'todo';
