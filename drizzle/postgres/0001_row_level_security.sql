DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_rw') THEN
    CREATE ROLE app_rw NOLOGIN NOBYPASSRLS;
  END IF;
END
$$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO app_rw;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_rw;
--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_rw;
--> statement-breakpoint
ALTER TABLE "accounts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "accounts_owner" ON "accounts" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
ALTER TABLE "api_integrations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "api_integrations_owner" ON "api_integrations" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
ALTER TABLE "csv_import_locks" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "csv_import_locks_owner" ON "csv_import_locks" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
ALTER TABLE "ledger_accounts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "ledger_accounts_owner" ON "ledger_accounts" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
ALTER TABLE "ledger_entries" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "ledger_entries_owner" ON "ledger_entries" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
ALTER TABLE "ledger_external_ids" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "ledger_external_ids_owner" ON "ledger_external_ids" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
ALTER TABLE "ledger_revisions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "ledger_revisions_owner" ON "ledger_revisions" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
ALTER TABLE "ledger_transactions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "ledger_transactions_owner" ON "ledger_transactions" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
ALTER TABLE "locations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "locations_owner" ON "locations" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
ALTER TABLE "merchant_categories" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "merchant_categories_owner" ON "merchant_categories" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
ALTER TABLE "recurring_payments" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "recurring_payments_owner" ON "recurring_payments" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
ALTER TABLE "sheet_import_layouts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "sheet_import_layouts_owner" ON "sheet_import_layouts" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
ALTER TABLE "sheet_import_rows" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "sheet_import_rows_owner" ON "sheet_import_rows" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
ALTER TABLE "sheet_imports" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "sheet_imports_owner" ON "sheet_imports" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
ALTER TABLE "transactions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "transactions_owner" ON "transactions" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
ALTER TABLE "usage_events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "usage_events_owner" ON "usage_events" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
ALTER TABLE "user_settings" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "user_settings_owner" ON "user_settings" AS PERMISSIVE FOR ALL TO app_rw USING ("user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("user_id" = (SELECT current_setting('app.user_id', true)));
--> statement-breakpoint
CREATE POLICY "usage_events_anonymous_insert" ON "usage_events" AS PERMISSIVE FOR INSERT TO app_rw WITH CHECK ("user_id" IS NULL);
--> statement-breakpoint
CREATE FUNCTION public.user_id_for_calendar_token(token text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT user_id FROM public.user_settings WHERE calendar_token = token LIMIT 1
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.user_id_for_calendar_token(text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.user_id_for_calendar_token(text) TO app_rw;
