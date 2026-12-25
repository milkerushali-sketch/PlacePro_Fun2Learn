CREATE TYPE "public"."roadmap_node_type" AS ENUM('ROOT', 'BRANCH', 'DOMAIN', 'COMPANY', 'TOPIC');--> statement-breakpoint
CREATE TYPE "public"."roadmap_progress_status" AS ENUM('IN_PROGRESS', 'COMPLETED');--> statement-breakpoint
CREATE TABLE "roadmap_nodes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"parent_id" uuid,
	"node_type" "roadmap_node_type" NOT NULL,
	"slug" varchar(100) NOT NULL,
	"title" varchar(160) NOT NULL,
	"description" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "roadmap_nodes_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "roadmap_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_profile_id" uuid NOT NULL,
	"roadmap_node_id" uuid NOT NULL,
	"status" "roadmap_progress_status" DEFAULT 'IN_PROGRESS' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "roadmap_progress_student_node_unique" UNIQUE("student_profile_id","roadmap_node_id")
);
--> statement-breakpoint
ALTER TABLE "roadmap_nodes" ADD CONSTRAINT "roadmap_nodes_parent_id_roadmap_nodes_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."roadmap_nodes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap_progress" ADD CONSTRAINT "roadmap_progress_student_profile_id_student_profiles_id_fk" FOREIGN KEY ("student_profile_id") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roadmap_progress" ADD CONSTRAINT "roadmap_progress_roadmap_node_id_roadmap_nodes_id_fk" FOREIGN KEY ("roadmap_node_id") REFERENCES "public"."roadmap_nodes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "roadmap_nodes_parent_order_idx" ON "roadmap_nodes" USING btree ("parent_id","sort_order");--> statement-breakpoint
CREATE INDEX "roadmap_nodes_type_published_idx" ON "roadmap_nodes" USING btree ("node_type","is_published");--> statement-breakpoint
CREATE INDEX "roadmap_progress_student_status_idx" ON "roadmap_progress" USING btree ("student_profile_id","status");--> statement-breakpoint
INSERT INTO "roadmap_nodes" ("node_type", "slug", "title", "sort_order")
VALUES ('ROOT', 'your-career-journey', 'Your Career Journey', 0)
ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "roadmap_nodes" ("parent_id", "node_type", "slug", "title", "sort_order")
SELECT root."id", seed."node_type"::"roadmap_node_type", seed."slug", seed."title", seed."sort_order"
FROM "roadmap_nodes" AS root
CROSS JOIN (VALUES
  ('BRANCH', 'learning-domains', 'Learning Domains', 0),
  ('BRANCH', 'target-companies', 'Target Companies', 1)
) AS seed("node_type", "slug", "title", "sort_order")
WHERE root."slug" = 'your-career-journey'
ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "roadmap_nodes" ("parent_id", "node_type", "slug", "title", "sort_order")
SELECT branch."id", seed."node_type"::"roadmap_node_type", seed."slug", seed."title", seed."sort_order"
FROM "roadmap_nodes" AS branch
CROSS JOIN (VALUES
  ('learning-domains', 'DOMAIN', 'personality-development', 'Personality Development', 0),
  ('learning-domains', 'DOMAIN', 'aptitude', 'Aptitude', 1),
  ('learning-domains', 'DOMAIN', 'programming-mcq-practice', 'Programming – MCQ Practice', 2),
  ('learning-domains', 'DOMAIN', 'programming-coding-practice', 'Programming – Coding Practice', 3),
  ('learning-domains', 'DOMAIN', 'communication-skills', 'Communication Skills', 4),
  ('learning-domains', 'DOMAIN', 'assessment-interview-preparation', 'Assessment & Interview Preparation', 5),
  ('target-companies', 'COMPANY', 'infosys', 'Infosys', 0),
  ('target-companies', 'COMPANY', 'capgemini', 'Capgemini', 1),
  ('target-companies', 'COMPANY', 'hcltech', 'HCLTech', 2),
  ('target-companies', 'COMPANY', 'cognizant', 'Cognizant', 3),
  ('target-companies', 'COMPANY', 'wipro', 'Wipro', 4),
  ('target-companies', 'COMPANY', 'deloitte', 'Deloitte', 5),
  ('target-companies', 'COMPANY', 'accenture', 'Accenture', 6),
  ('target-companies', 'COMPANY', 'ibm', 'IBM', 7),
  ('target-companies', 'COMPANY', 'tcs', 'TCS', 8)
) AS seed("parent_slug", "node_type", "slug", "title", "sort_order")
WHERE branch."slug" = seed."parent_slug"
ON CONFLICT ("slug") DO NOTHING;