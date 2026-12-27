CREATE TABLE "ledger_debt_dues" (
	"user_id" text NOT NULL,
	"account_id" text NOT NULL,
	"due_on" date NOT NULL,
	"amount_minor" bigint,
	"origin" text NOT NULL,
	CONSTRAINT "ledger_debt_dues_user_id_account_id_due_on_pk" PRIMARY KEY("user_id","account_id","due_on"),
	CONSTRAINT "ledger_debt_dues_amount_check" CHECK ("ledger_debt_dues"."amount_minor" BETWEEN 1 AND 9007199254740991),
	CONSTRAINT "ledger_debt_dues_origin_check" CHECK ("ledger_debt_dues"."origin" = 'date_only' OR ("ledger_debt_dues"."origin" IN ('opening', 'manual') AND "ledger_debt_dues"."amount_minor" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "ledger_debt_dues" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ledger_debts" (
	"account_id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"currency" text NOT NULL,
	"opened_on" date NOT NULL,
	"balance_known" boolean NOT NULL,
	CONSTRAINT "ledger_debts_owner_account_uniq" UNIQUE("user_id","account_id")
);
--> statement-breakpoint
ALTER TABLE "ledger_debts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ledger_accounts" DROP CONSTRAINT "ledger_accounts_kind_check";--> statement-breakpoint
ALTER TABLE "ledger_entries" ADD COLUMN "debt_due_on" date;--> statement-breakpoint
ALTER TABLE "ledger_debt_dues" ADD CONSTRAINT "ledger_debt_dues_owner_fk" FOREIGN KEY ("user_id","account_id") REFERENCES "public"."ledger_debts"("user_id","account_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_debts" ADD CONSTRAINT "ledger_debts_account_fk" FOREIGN KEY ("user_id","account_id","currency") REFERENCES "public"."ledger_accounts"("user_id","id","currency") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_debt_due_fk" FOREIGN KEY ("user_id","account_id","debt_due_on") REFERENCES "public"."ledger_debt_dues"("user_id","account_id","due_on") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_accounts" ADD CONSTRAINT "ledger_accounts_kind_check" CHECK ("ledger_accounts"."kind" IN ('asset', 'liability', 'expense', 'income', 'bridge', 'pending', 'transit', 'equity'));--> statement-breakpoint
CREATE POLICY "ledger_debt_dues_owner" ON "ledger_debt_dues" AS PERMISSIVE FOR ALL TO "app_rw" USING ("ledger_debt_dues"."user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("ledger_debt_dues"."user_id" = (SELECT current_setting('app.user_id', true)));--> statement-breakpoint
CREATE POLICY "ledger_debts_owner" ON "ledger_debts" AS PERMISSIVE FOR ALL TO "app_rw" USING ("ledger_debts"."user_id" = (SELECT current_setting('app.user_id', true))) WITH CHECK ("ledger_debts"."user_id" = (SELECT current_setting('app.user_id', true)));