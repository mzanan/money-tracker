CREATE TABLE "debt_reminders" (
	"user_id" text NOT NULL,
	"account_id" text PRIMARY KEY NOT NULL,
	"reminder_id" text NOT NULL,
	"version" text NOT NULL,
	"installment_minor" bigint NOT NULL,
	CONSTRAINT "debt_reminders_reminder_id_unique" UNIQUE("reminder_id"),
	CONSTRAINT "debt_reminders_amount_check" CHECK ("debt_reminders"."installment_minor" BETWEEN 1 AND 9007199254740991)
);
--> statement-breakpoint
ALTER TABLE "debt_reminders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "debt_reminders" ADD CONSTRAINT "debt_reminders_debt_fk" FOREIGN KEY ("user_id","account_id") REFERENCES "public"."ledger_debts"("user_id","account_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "debt_reminders" ADD CONSTRAINT "debt_reminders_reminder_fk" FOREIGN KEY ("user_id","reminder_id") REFERENCES "public"."recurring_payments"("user_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "debt_reminders_owner" ON "debt_reminders" AS PERMISSIVE FOR ALL TO "app_rw" USING (user_id = (SELECT current_setting('app.user_id', true))) WITH CHECK (user_id = (SELECT current_setting('app.user_id', true)));