CREATE TABLE "bills" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(32) NOT NULL,
	"title" varchar(160) NOT NULL,
	"bank_bin" varchar(16) NOT NULL,
	"account_no" varchar(40) NOT NULL,
	"account_name" varchar(120),
	"tax_percent" numeric(5, 2) DEFAULT '0' NOT NULL,
	"service_fee_percent" numeric(5, 2) DEFAULT '0' NOT NULL,
	"discount_value" integer DEFAULT 0 NOT NULL,
	"discount_type" varchar(16) DEFAULT 'amount' NOT NULL,
	"rounding_mode" varchar(16) DEFAULT 'exact' NOT NULL,
	"edit_secret" varchar(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "item_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_id" uuid NOT NULL,
	"participant_id" uuid NOT NULL,
	"share_weight" numeric(5, 2) DEFAULT '1' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bill_id" uuid NOT NULL,
	"name" varchar(160) NOT NULL,
	"unit_price" integer NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "participants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bill_id" uuid NOT NULL,
	"name" varchar(80) NOT NULL,
	"is_paid" boolean DEFAULT false NOT NULL,
	"paid_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "item_assignments" ADD CONSTRAINT "item_assignments_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_assignments" ADD CONSTRAINT "item_assignments_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_bill_id_bills_id_fk" FOREIGN KEY ("bill_id") REFERENCES "public"."bills"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participants" ADD CONSTRAINT "participants_bill_id_bills_id_fk" FOREIGN KEY ("bill_id") REFERENCES "public"."bills"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "bills_slug_unique_idx" ON "bills" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "item_assignments_item_participant_unique_idx" ON "item_assignments" USING btree ("item_id","participant_id");--> statement-breakpoint
CREATE INDEX "item_assignments_participant_id_idx" ON "item_assignments" USING btree ("participant_id");--> statement-breakpoint
CREATE INDEX "items_bill_id_idx" ON "items" USING btree ("bill_id");--> statement-breakpoint
CREATE INDEX "participants_bill_id_idx" ON "participants" USING btree ("bill_id");