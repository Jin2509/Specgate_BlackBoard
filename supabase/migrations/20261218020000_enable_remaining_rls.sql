-- Closes the Data API on tables the backend had created or altered without row level security.
-- The backend connects as the table owner, which RLS does not restrict.

DO $$
DECLARE
    table_name text;
BEGIN
    FOREACH table_name IN ARRAY ARRAY['ws_api_tokens', 'ws_comments', 'ws_conversation_documents'] LOOP
        IF to_regclass('public.' || table_name) IS NULL THEN
            CONTINUE;
        END IF;
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
            EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', table_name);
        END IF;
    END LOOP;
END $$;
