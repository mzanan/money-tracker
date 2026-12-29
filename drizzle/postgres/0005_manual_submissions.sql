CREATE TABLE "manual_submissions" (
	"user_id" text NOT NULL,
	"request_id" text NOT NULL,
	"input_hash" text NOT NULL,
	"transaction_id" text NOT NULL,
	"first_entry" boolean NOT NULL,
	CONSTRAINT "manual_submissions_user_id_request_id_pk" PRIMARY KEY("user_id","request_id")
);
--> statement-breakpoint
ALTER TABLE "manual_submissions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "manual_submissions" ADD CONSTRAINT "manual_submissions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "manual_submissions_owner" ON "manual_submissions" AS PERMISSIVE FOR ALL TO "app_rw" USING (user_id = (SELECT current_setting('app.user_id', true))) WITH CHECK (user_id = (SELECT current_setting('app.user_id', true)));