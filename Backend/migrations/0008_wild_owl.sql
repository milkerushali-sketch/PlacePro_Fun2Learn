CREATE TYPE "public"."coding_submission_status" AS ENUM('SAVED_PENDING_SANDBOX', 'REVIEWED_BY_AI');--> statement-breakpoint
CREATE TYPE "public"."exam_mode" AS ENUM('PRACTICE', 'FORMAL');--> statement-breakpoint
CREATE TABLE "achievement_definitions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(100) NOT NULL,
	"title" varchar(160) NOT NULL,
	"description" text NOT NULL,
	"category" varchar(60) NOT NULL,
	"icon" varchar(40) DEFAULT 'achievement' NOT NULL,
	"metric_key" varchar(64) NOT NULL,
	"threshold" integer DEFAULT 1 NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "achievement_definitions_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "coding_problems" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"roadmap_node_id" uuid NOT NULL,
	"slug" varchar(120) NOT NULL,
	"title" varchar(180) NOT NULL,
	"difficulty" "difficulty_level" DEFAULT 'EASY' NOT NULL,
	"description" text NOT NULL,
	"constraints" text,
	"examples_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"starter_code_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"hints_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"expected_complexity" varchar(120),
	"is_published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "coding_problems_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "coding_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_profile_id" uuid NOT NULL,
	"problem_id" uuid,
	"roadmap_node_id" uuid,
	"language" varchar(40) NOT NULL,
	"source_code" text NOT NULL,
	"status" "coding_submission_status" DEFAULT 'SAVED_PENDING_SANDBOX' NOT NULL,
	"ai_review_json" jsonb,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "company_prep_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_profile_id" uuid NOT NULL,
	"company_profile_id" uuid NOT NULL,
	"item_key" varchar(120) NOT NULL,
	"is_completed" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "company_prep_progress_unique" UNIQUE("student_profile_id","company_profile_id","item_key")
);
--> statement-breakpoint
CREATE TABLE "company_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"roadmap_node_id" uuid NOT NULL,
	"slug" varchar(100) NOT NULL,
	"industry" varchar(120) NOT NULL,
	"overview" text NOT NULL,
	"hiring_pattern" text NOT NULL,
	"difficulty" "difficulty_level" DEFAULT 'MEDIUM' NOT NULL,
	"focus_areas_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"rounds_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"checklist_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"resources_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "company_profiles_roadmap_node_id_unique" UNIQUE("roadmap_node_id"),
	CONSTRAINT "company_profiles_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "student_achievements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_profile_id" uuid NOT NULL,
	"achievement_id" uuid NOT NULL,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "student_achievements_unique" UNIQUE("student_profile_id","achievement_id")
);
--> statement-breakpoint
ALTER TABLE "assessment_attempts" ADD COLUMN "proctoring_consent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "assessment_attempts" ADD COLUMN "proctoring_events_json" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN "exam_mode" "exam_mode" DEFAULT 'FORMAL' NOT NULL;--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN "passing_percentage" integer DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN "proctoring_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "coding_problems" ADD CONSTRAINT "coding_problems_roadmap_node_id_roadmap_nodes_id_fk" FOREIGN KEY ("roadmap_node_id") REFERENCES "public"."roadmap_nodes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_submissions" ADD CONSTRAINT "coding_submissions_student_profile_id_student_profiles_id_fk" FOREIGN KEY ("student_profile_id") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_submissions" ADD CONSTRAINT "coding_submissions_problem_id_coding_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."coding_problems"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coding_submissions" ADD CONSTRAINT "coding_submissions_roadmap_node_id_roadmap_nodes_id_fk" FOREIGN KEY ("roadmap_node_id") REFERENCES "public"."roadmap_nodes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_prep_progress" ADD CONSTRAINT "company_prep_progress_student_profile_id_student_profiles_id_fk" FOREIGN KEY ("student_profile_id") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_prep_progress" ADD CONSTRAINT "company_prep_progress_company_profile_id_company_profiles_id_fk" FOREIGN KEY ("company_profile_id") REFERENCES "public"."company_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_profiles" ADD CONSTRAINT "company_profiles_roadmap_node_id_roadmap_nodes_id_fk" FOREIGN KEY ("roadmap_node_id") REFERENCES "public"."roadmap_nodes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_achievements" ADD CONSTRAINT "student_achievements_student_profile_id_student_profiles_id_fk" FOREIGN KEY ("student_profile_id") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_achievements" ADD CONSTRAINT "student_achievements_achievement_id_achievement_definitions_id_fk" FOREIGN KEY ("achievement_id") REFERENCES "public"."achievement_definitions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "coding_problems_topic_diff_idx" ON "coding_problems" USING btree ("roadmap_node_id","difficulty");--> statement-breakpoint
CREATE INDEX "coding_submissions_student_submitted_idx" ON "coding_submissions" USING btree ("student_profile_id","submitted_at");--> statement-breakpoint
CREATE INDEX "coding_submissions_problem_idx" ON "coding_submissions" USING btree ("problem_id");--> statement-breakpoint
CREATE INDEX "company_prep_progress_student_company_idx" ON "company_prep_progress" USING btree ("student_profile_id","company_profile_id");--> statement-breakpoint
CREATE INDEX "student_achievements_student_idx" ON "student_achievements" USING btree ("student_profile_id");