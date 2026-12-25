ALTER TABLE "users" ADD COLUMN "placepro_student_id" varchar(191);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "placepro_email" varchar(320);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "placepro_full_name" varchar(120);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "placepro_status" varchar(32);--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_placepro_student_id_unique" UNIQUE("placepro_student_id");