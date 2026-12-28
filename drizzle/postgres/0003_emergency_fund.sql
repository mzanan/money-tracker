CREATE TABLE "emergency_reserves" (
	"user_id" text NOT NULL,
	"currency" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	"source" text NOT NULL,
	CONSTRAINT "emergency_reserves_user_id_source_currency_pk" PRIMARY KEY("user_id","source","currency"),
	CONSTRAINT "reserve_target_check" CHECK ("emergency_reserves"."amount_minor" BETWEEN 1 AND 9007199254740991)
);
--> statement-breakpoint
ALTER TABLE "emergency_reserves" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "emergency_spending" (
	"user_id" text NOT NULL,
	"currency" text NOT NULL,
	"amount_minor" bigint NOT NULL,
	CONSTRAINT "emergency_spending_user_id_pk" PRIMARY KEY("user_id"),
	CONSTRAINT "emergency_spending_check" CHECK ("emergency_spending"."amount_minor" BETWEEN 0 AND 9007199254740991)
);
--> statement-breakpoint
ALTER TABLE "emergency_spending" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "emergency_reserves" ADD CONSTRAINT "emergency_reserves_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "emergency_spending" ADD CONSTRAINT "emergency_spending_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "emergency_reserves_owner" ON "emergency_reserves" AS PERMISSIVE FOR ALL TO "app_rw" USING (user_id = (SELECT current_setting('app.user_id', true))) WITH CHECK (user_id = (SELECT current_setting('app.user_id', true)));--> statement-breakpoint
CREATE POLICY "emergency_spending_owner" ON "emergency_spending" AS PERMISSIVE FOR ALL TO "app_rw" USING (user_id = (SELECT current_setting('app.user_id', true))) WITH CHECK (user_id = (SELECT current_setting('app.user_id', true)));