CREATE TABLE "contacts" (
	"id" serial PRIMARY KEY NOT NULL,
	"tenant_id" integer NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"type" text NOT NULL,
	"package_number" text,
	"message" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "packages" (
	"id" serial PRIMARY KEY NOT NULL,
	"tenant_id" integer NOT NULL,
	"tracking_id" text NOT NULL,
	"user_id" integer NOT NULL,
	"description" text NOT NULL,
	"weight" text NOT NULL,
	"status" text DEFAULT 'received_us' NOT NULL,
	"estimated_date" timestamp with time zone,
	"received_date" timestamp with time zone,
	"transit_date" timestamp with time zone,
	"arrived_date" timestamp with time zone,
	"ready_date" timestamp with time zone,
	"delivered_date" timestamp with time zone,
	"cost" text,
	CONSTRAINT "packages_tracking_id_unique" UNIQUE("tracking_id"),
	CONSTRAINT "packages_status_check" CHECK ("packages"."status" in ('received_us', 'transit', 'arrived', 'ready', 'delivered'))
);
--> statement-breakpoint
CREATE TABLE "tenants" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"logo_url" text,
	"primary_color" text,
	"id_prefix" text DEFAULT 'EV' NOT NULL,
	"mailbox_seq" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tenants_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"tenant_id" integer NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"password" text NOT NULL,
	"mailbox_id" text NOT NULL,
	"member_since" timestamp with time zone DEFAULT now() NOT NULL,
	"plan" text DEFAULT 'basic' NOT NULL,
	"is_admin" boolean DEFAULT false NOT NULL,
	CONSTRAINT "users_tenant_email_unique" UNIQUE("tenant_id","email"),
	CONSTRAINT "users_tenant_mailbox_unique" UNIQUE("tenant_id","mailbox_id"),
	CONSTRAINT "users_tenant_id_id_unique" UNIQUE("tenant_id","id")
);
--> statement-breakpoint
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "packages" ADD CONSTRAINT "packages_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "packages" ADD CONSTRAINT "packages_tenant_user_fk" FOREIGN KEY ("tenant_id","user_id") REFERENCES "public"."users"("tenant_id","id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contacts_tenant_resolved_idx" ON "contacts" USING btree ("tenant_id","resolved");--> statement-breakpoint
CREATE INDEX "packages_tenant_user_idx" ON "packages" USING btree ("tenant_id","user_id");--> statement-breakpoint
CREATE INDEX "packages_tenant_status_idx" ON "packages" USING btree ("tenant_id","status");