ALTER TABLE "assessment_attempts" ADD COLUMN "visited_question_ids_json" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "assessment_attempts" ADD COLUMN "marked_review_ids_json" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "assessments" ADD COLUMN "negative_marks" real DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_negative_marks_non_negative" CHECK ("assessments"."negative_marks" >= 0);