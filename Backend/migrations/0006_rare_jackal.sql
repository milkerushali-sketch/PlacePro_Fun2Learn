CREATE TYPE "public"."ai_usage_status" AS ENUM('SUCCESS', 'ERROR', 'RATE_LIMITED', 'UNAVAILABLE');--> statement-breakpoint
CREATE TYPE "public"."assessment_attempt_status" AS ENUM('IN_PROGRESS', 'SUBMITTED', 'EXPIRED');--> statement-breakpoint
CREATE TYPE "public"."chat_role" AS ENUM('user', 'assistant');--> statement-breakpoint
CREATE TYPE "public"."difficulty_level" AS ENUM('EASY', 'MEDIUM', 'HARD');--> statement-breakpoint
CREATE TYPE "public"."interview_session_status" AS ENUM('ACTIVE', 'COMPLETED');--> statement-breakpoint
CREATE TYPE "public"."interview_turn_kind" AS ENUM('TECHNICAL', 'BEHAVIORAL', 'FOLLOW_UP');--> statement-breakpoint
CREATE TYPE "public"."interview_type" AS ENUM('TECHNICAL', 'BEHAVIORAL', 'MIXED');--> statement-breakpoint
CREATE TYPE "public"."question_source" AS ENUM('GEMINI', 'CURATED');--> statement-breakpoint
CREATE TYPE "public"."question_type" AS ENUM('SINGLE_MCQ', 'MULTIPLE_SELECT', 'TRUE_FALSE', 'FILL_BLANK', 'NUMERICAL', 'CONCEPTUAL', 'SCENARIO', 'CODING');--> statement-breakpoint
CREATE TYPE "public"."question_validation_status" AS ENUM('APPROVED', 'NEEDS_REVIEW', 'REJECTED');--> statement-breakpoint
CREATE TABLE "ai_usage_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"feature" varchar(64) NOT NULL,
	"model" varchar(120) NOT NULL,
	"student_profile_id" uuid,
	"status" "ai_usage_status" NOT NULL,
	"prompt_tokens" integer,
	"output_tokens" integer,
	"total_tokens" integer,
	"duration_ms" integer DEFAULT 0 NOT NULL,
	"error_code" varchar(64),
	"request_id" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assessment_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assessment_id" uuid NOT NULL,
	"student_profile_id" uuid NOT NULL,
	"roadmap_node_id" uuid NOT NULL,
	"question_order_json" jsonb NOT NULL,
	"status" "assessment_attempt_status" DEFAULT 'IN_PROGRESS' NOT NULL,
	"total_marks" real DEFAULT 0 NOT NULL,
	"score" real,
	"percentage" real,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	"submitted_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assessment_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assessment_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "assessment_questions_unique" UNIQUE("assessment_id","question_id")
);
--> statement-breakpoint
CREATE TABLE "assessment_responses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"attempt_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"student_answer_json" jsonb NOT NULL,
	"is_correct" boolean,
	"marks_awarded" real DEFAULT 0 NOT NULL,
	"evaluation_method" varchar(40) DEFAULT 'PENDING' NOT NULL,
	"feedback" text,
	"answered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"evaluated_at" timestamp with time zone,
	CONSTRAINT "assessment_responses_attempt_question_unique" UNIQUE("attempt_id","question_id")
);
--> statement-breakpoint
CREATE TABLE "assessments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"roadmap_node_id" uuid NOT NULL,
	"title" varchar(200) NOT NULL,
	"description" text,
	"difficulty" "difficulty_level",
	"time_limit_seconds" integer,
	"shuffle_questions" boolean DEFAULT true NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chat_conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_profile_id" uuid NOT NULL,
	"roadmap_node_id" uuid,
	"title" varchar(160) DEFAULT 'New conversation' NOT NULL,
	"context_type" varchar(40) DEFAULT 'GENERAL' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chat_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"role" "chat_role" NOT NULL,
	"content" text NOT NULL,
	"metadata_json" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "interview_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_profile_id" uuid NOT NULL,
	"roadmap_node_id" uuid,
	"role_target" varchar(160) NOT NULL,
	"interview_type" "interview_type" DEFAULT 'MIXED' NOT NULL,
	"difficulty" "difficulty_level" DEFAULT 'MEDIUM' NOT NULL,
	"status" "interview_session_status" DEFAULT 'ACTIVE' NOT NULL,
	"summary_json" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "interview_turns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"turn_order" integer NOT NULL,
	"question_text" text NOT NULL,
	"question_kind" "interview_turn_kind" DEFAULT 'TECHNICAL' NOT NULL,
	"student_answer" text,
	"evaluation_json" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"answered_at" timestamp with time zone,
	CONSTRAINT "interview_turns_session_order_unique" UNIQUE("session_id","turn_order")
);
--> statement-breakpoint
CREATE TABLE "learning_lesson_progress" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_profile_id" uuid NOT NULL,
	"learning_lesson_id" uuid NOT NULL,
	"status" "roadmap_progress_status" DEFAULT 'IN_PROGRESS' NOT NULL,
	"last_position" integer DEFAULT 0 NOT NULL,
	"activity_completed_at" timestamp with time zone,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learning_lesson_progress_student_lesson_unique" UNIQUE("student_profile_id","learning_lesson_id"),
	CONSTRAINT "learning_lesson_progress_last_position_range" CHECK ("learning_lesson_progress"."last_position" BETWEEN 0 AND 100)
);
--> statement-breakpoint
CREATE TABLE "learning_lessons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learning_topic_id" uuid NOT NULL,
	"slug" varchar(100) NOT NULL,
	"title" varchar(160) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"content_json" jsonb NOT NULL,
	"evaluation_json" jsonb NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learning_lessons_topic_slug_unique" UNIQUE("learning_topic_id","slug")
);
--> statement-breakpoint
CREATE TABLE "learning_topics" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"roadmap_node_id" uuid NOT NULL,
	"overview_json" jsonb NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learning_topics_roadmap_node_id_unique" UNIQUE("roadmap_node_id")
);
--> statement-breakpoint
CREATE TABLE "question_bank" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"roadmap_node_id" uuid NOT NULL,
	"question_type" "question_type" NOT NULL,
	"difficulty" "difficulty_level" DEFAULT 'MEDIUM' NOT NULL,
	"prompt" text NOT NULL,
	"options_json" jsonb,
	"correct_answer_json" jsonb NOT NULL,
	"explanation" text NOT NULL,
	"concept_tags_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"marks" real DEFAULT 1 NOT NULL,
	"tolerance" real,
	"content_hash" varchar(64) NOT NULL,
	"validation_status" "question_validation_status" DEFAULT 'NEEDS_REVIEW' NOT NULL,
	"validation_issues_json" jsonb,
	"source" "question_source" DEFAULT 'GEMINI' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "question_bank_content_hash_unique" UNIQUE("content_hash"),
	CONSTRAINT "question_bank_marks_positive" CHECK ("question_bank"."marks" > 0)
);
--> statement-breakpoint
ALTER TABLE "ai_usage_logs" ADD CONSTRAINT "ai_usage_logs_student_profile_id_student_profiles_id_fk" FOREIGN KEY ("student_profile_id") REFERENCES "public"."student_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_attempts" ADD CONSTRAINT "assessment_attempts_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_attempts" ADD CONSTRAINT "assessment_attempts_student_profile_id_student_profiles_id_fk" FOREIGN KEY ("student_profile_id") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_attempts" ADD CONSTRAINT "assessment_attempts_roadmap_node_id_roadmap_nodes_id_fk" FOREIGN KEY ("roadmap_node_id") REFERENCES "public"."roadmap_nodes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_questions" ADD CONSTRAINT "assessment_questions_assessment_id_assessments_id_fk" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_questions" ADD CONSTRAINT "assessment_questions_question_id_question_bank_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."question_bank"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_responses" ADD CONSTRAINT "assessment_responses_attempt_id_assessment_attempts_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."assessment_attempts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_responses" ADD CONSTRAINT "assessment_responses_question_id_question_bank_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."question_bank"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_roadmap_node_id_roadmap_nodes_id_fk" FOREIGN KEY ("roadmap_node_id") REFERENCES "public"."roadmap_nodes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessments" ADD CONSTRAINT "assessments_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_conversations" ADD CONSTRAINT "chat_conversations_student_profile_id_student_profiles_id_fk" FOREIGN KEY ("student_profile_id") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_conversations" ADD CONSTRAINT "chat_conversations_roadmap_node_id_roadmap_nodes_id_fk" FOREIGN KEY ("roadmap_node_id") REFERENCES "public"."roadmap_nodes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_conversation_id_chat_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."chat_conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interview_sessions" ADD CONSTRAINT "interview_sessions_student_profile_id_student_profiles_id_fk" FOREIGN KEY ("student_profile_id") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interview_sessions" ADD CONSTRAINT "interview_sessions_roadmap_node_id_roadmap_nodes_id_fk" FOREIGN KEY ("roadmap_node_id") REFERENCES "public"."roadmap_nodes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "interview_turns" ADD CONSTRAINT "interview_turns_session_id_interview_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."interview_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_lesson_progress" ADD CONSTRAINT "learning_lesson_progress_student_profile_id_student_profiles_id_fk" FOREIGN KEY ("student_profile_id") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_lesson_progress" ADD CONSTRAINT "learning_lesson_progress_learning_lesson_id_learning_lessons_id_fk" FOREIGN KEY ("learning_lesson_id") REFERENCES "public"."learning_lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_lessons" ADD CONSTRAINT "learning_lessons_learning_topic_id_learning_topics_id_fk" FOREIGN KEY ("learning_topic_id") REFERENCES "public"."learning_topics"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learning_topics" ADD CONSTRAINT "learning_topics_roadmap_node_id_roadmap_nodes_id_fk" FOREIGN KEY ("roadmap_node_id") REFERENCES "public"."roadmap_nodes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_bank" ADD CONSTRAINT "question_bank_roadmap_node_id_roadmap_nodes_id_fk" FOREIGN KEY ("roadmap_node_id") REFERENCES "public"."roadmap_nodes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_bank" ADD CONSTRAINT "question_bank_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ai_usage_logs_feature_created_idx" ON "ai_usage_logs" USING btree ("feature","created_at");--> statement-breakpoint
CREATE INDEX "ai_usage_logs_student_created_idx" ON "ai_usage_logs" USING btree ("student_profile_id","created_at");--> statement-breakpoint
CREATE INDEX "assessment_attempts_student_started_idx" ON "assessment_attempts" USING btree ("student_profile_id","started_at");--> statement-breakpoint
CREATE INDEX "assessment_attempts_student_topic_idx" ON "assessment_attempts" USING btree ("student_profile_id","roadmap_node_id");--> statement-breakpoint
CREATE INDEX "assessment_attempts_assessment_idx" ON "assessment_attempts" USING btree ("assessment_id");--> statement-breakpoint
CREATE INDEX "assessment_questions_order_idx" ON "assessment_questions" USING btree ("assessment_id","sort_order");--> statement-breakpoint
CREATE INDEX "assessment_responses_attempt_idx" ON "assessment_responses" USING btree ("attempt_id");--> statement-breakpoint
CREATE INDEX "assessments_topic_published_idx" ON "assessments" USING btree ("roadmap_node_id","is_published");--> statement-breakpoint
CREATE INDEX "chat_conversations_student_updated_idx" ON "chat_conversations" USING btree ("student_profile_id","updated_at");--> statement-breakpoint
CREATE INDEX "chat_messages_conversation_created_idx" ON "chat_messages" USING btree ("conversation_id","created_at");--> statement-breakpoint
CREATE INDEX "interview_sessions_student_created_idx" ON "interview_sessions" USING btree ("student_profile_id","created_at");--> statement-breakpoint
CREATE INDEX "interview_turns_session_idx" ON "interview_turns" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "learning_lesson_progress_student_status_idx" ON "learning_lesson_progress" USING btree ("student_profile_id","status");--> statement-breakpoint
CREATE INDEX "learning_lessons_topic_order_idx" ON "learning_lessons" USING btree ("learning_topic_id","sort_order");--> statement-breakpoint
CREATE INDEX "question_bank_topic_status_difficulty_idx" ON "question_bank" USING btree ("roadmap_node_id","validation_status","difficulty");--> statement-breakpoint
CREATE INDEX "question_bank_type_idx" ON "question_bank" USING btree ("question_type");