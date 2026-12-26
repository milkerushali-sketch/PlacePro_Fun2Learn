import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", ["STUDENT", "ADMIN"]);
export const userStatusEnum = pgEnum("user_status", ["ACTIVE", "SUSPENDED"]);
export const roadmapNodeTypeEnum = pgEnum("roadmap_node_type", ["ROOT", "BRANCH", "DOMAIN", "COMPANY", "TOPIC"]);
export const roadmapProgressStatusEnum = pgEnum("roadmap_progress_status", ["IN_PROGRESS", "COMPLETED"]);

/* New AI & Assessment Enums */
export const questionTypeEnum = pgEnum("question_type", [
  "SINGLE_MCQ",
  "MULTIPLE_SELECT",
  "TRUE_FALSE",
  "FILL_BLANK",
  "NUMERICAL",
  "CONCEPTUAL",
  "SCENARIO",
  "CODING",
]);
export const difficultyLevelEnum = pgEnum("difficulty_level", ["EASY", "MEDIUM", "HARD"]);
export const questionValidationStatusEnum = pgEnum("question_validation_status", [
  "APPROVED",
  "NEEDS_REVIEW",
  "REJECTED",
]);
export const questionSourceEnum = pgEnum("question_source", ["GEMINI", "CURATED"]);
export const assessmentAttemptStatusEnum = pgEnum("assessment_attempt_status", [
  "IN_PROGRESS",
  "SUBMITTED",
  "EXPIRED",
]);
export const chatRoleEnum = pgEnum("chat_role", ["user", "assistant"]);
export const interviewTypeEnum = pgEnum("interview_type", ["TECHNICAL", "BEHAVIORAL", "MIXED"]);
export const interviewSessionStatusEnum = pgEnum("interview_session_status", ["ACTIVE", "COMPLETED"]);
export const interviewTurnKindEnum = pgEnum("interview_turn_kind", ["TECHNICAL", "BEHAVIORAL", "FOLLOW_UP"]);
export const aiUsageStatusEnum = pgEnum("ai_usage_status", ["SUCCESS", "ERROR", "RATE_LIMITED", "UNAVAILABLE"]);
export const examModeEnum = pgEnum("exam_mode", ["PRACTICE", "FORMAL"]);
export const codingSubmissionStatusEnum = pgEnum("coding_submission_status", [
  "SAVED_PENDING_SANDBOX",
  "REVIEWED_BY_AI",
]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  placeproStudentId: varchar("placepro_student_id", { length: 191 }).unique(),
  placeproEmail: varchar("placepro_email", { length: 320 }),
  placeproFullName: varchar("placepro_full_name", { length: 120 }),
  placeproStatus: varchar("placepro_status", { length: 32 }),
  email: varchar("email", { length: 320 }).notNull().unique(),
  passwordHash: text("password_hash"),
  role: userRoleEnum("role").notNull().default("STUDENT"),
  status: userStatusEnum("status").notNull().default("ACTIVE"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
}, (table) => ({
  roleStatusIdx: index("users_role_status_idx").on(table.role, table.status),
}));

export const studentProfiles = pgTable("student_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  fullName: varchar("full_name", { length: 120 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionIdHash: varchar("session_id_hash", { length: 64 }).notNull().unique(),
  csrfTokenHash: varchar("csrf_token_hash", { length: 64 }).notNull(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userExpiryIdx: index("sessions_user_expiry_idx").on(table.userId, table.expiresAt),
}));

export const externalIdentities = pgTable("external_identities", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  provider: varchar("provider", { length: 64 }).notNull(),
  externalStudentId: varchar("external_student_id", { length: 191 }).notNull(),
  verifiedEmail: varchar("verified_email", { length: 320 }).notNull(),
  displayName: varchar("display_name", { length: 120 }).notNull(),
  accountStatus: varchar("account_status", { length: 32 }).notNull().default("ACTIVE"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  providerExternalUnique: unique("external_identities_provider_external_unique").on(table.provider, table.externalStudentId),
  providerEmailUnique: unique("external_identities_provider_email_unique").on(table.provider, table.verifiedEmail),
  userProviderUnique: unique("external_identities_user_provider_unique").on(table.userId, table.provider),
}));

export const roadmapNodes = pgTable("roadmap_nodes", {
  id: uuid("id").primaryKey().defaultRandom(),
  parentId: uuid("parent_id").references(() => roadmapNodes.id, { onDelete: "restrict" }),
  nodeType: roadmapNodeTypeEnum("node_type").notNull(),
  slug: varchar("slug", { length: 100 }).notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  description: text("description"),
  sortOrder: integer("sort_order").notNull().default(0),
  isPublished: boolean("is_published").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  parentOrderIdx: index("roadmap_nodes_parent_order_idx").on(table.parentId, table.sortOrder),
  typePublishedIdx: index("roadmap_nodes_type_published_idx").on(table.nodeType, table.isPublished),
  parentSlugUnique: uniqueIndex("roadmap_nodes_parent_slug_unique").on(table.parentId, table.slug),
}));

export const roadmapProgress = pgTable("roadmap_progress", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentProfileId: uuid("student_profile_id").notNull().references(() => studentProfiles.id, { onDelete: "cascade" }),
  roadmapNodeId: uuid("roadmap_node_id").notNull().references(() => roadmapNodes.id, { onDelete: "cascade" }),
  status: roadmapProgressStatusEnum("status").notNull().default("IN_PROGRESS"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  studentNodeUnique: unique("roadmap_progress_student_node_unique").on(table.studentProfileId, table.roadmapNodeId),
  studentStatusIdx: index("roadmap_progress_student_status_idx").on(table.studentProfileId, table.status),
}));

export const learningTopics = pgTable("learning_topics", {
  id: uuid("id").primaryKey().defaultRandom(),
  roadmapNodeId: uuid("roadmap_node_id").notNull().unique().references(() => roadmapNodes.id, { onDelete: "restrict" }),
  overviewJson: jsonb("overview_json").notNull(),
  isPublished: boolean("is_published").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const learningLessons = pgTable("learning_lessons", {
  id: uuid("id").primaryKey().defaultRandom(),
  learningTopicId: uuid("learning_topic_id").notNull().references(() => learningTopics.id, { onDelete: "restrict" }),
  slug: varchar("slug", { length: 100 }).notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  contentJson: jsonb("content_json").notNull(),
  evaluationJson: jsonb("evaluation_json").notNull(),
  isPublished: boolean("is_published").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  topicSlugUnique: unique("learning_lessons_topic_slug_unique").on(table.learningTopicId, table.slug),
  topicOrderIdx: index("learning_lessons_topic_order_idx").on(table.learningTopicId, table.sortOrder),
}));

export const learningLessonProgress = pgTable("learning_lesson_progress", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentProfileId: uuid("student_profile_id").notNull().references(() => studentProfiles.id, { onDelete: "cascade" }),
  learningLessonId: uuid("learning_lesson_id").notNull().references(() => learningLessons.id, { onDelete: "cascade" }),
  status: roadmapProgressStatusEnum("status").notNull().default("IN_PROGRESS"),
  lastPosition: integer("last_position").notNull().default(0),
  activityCompletedAt: timestamp("activity_completed_at", { withTimezone: true }),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  studentLessonUnique: unique("learning_lesson_progress_student_lesson_unique").on(table.studentProfileId, table.learningLessonId),
  studentStatusIdx: index("learning_lesson_progress_student_status_idx").on(table.studentProfileId, table.status),
  lastPositionRange: check("learning_lesson_progress_last_position_range", sql`${table.lastPosition} BETWEEN 0 AND 100`),
}));

/* =========================================================================
   Question Bank, Assessments, Quiz Attempts & Evaluation
   ========================================================================= */

export const questionBank = pgTable("question_bank", {
  id: uuid("id").primaryKey().defaultRandom(),
  roadmapNodeId: uuid("roadmap_node_id").notNull().references(() => roadmapNodes.id, { onDelete: "restrict" }),
  questionType: questionTypeEnum("question_type").notNull(),
  difficulty: difficultyLevelEnum("difficulty").notNull().default("MEDIUM"),
  prompt: text("prompt").notNull(),
  optionsJson: jsonb("options_json"),
  correctAnswerJson: jsonb("correct_answer_json").notNull(),
  explanation: text("explanation").notNull(),
  conceptTagsJson: jsonb("concept_tags_json").notNull().default(sql`'[]'::jsonb`),
  marks: real("marks").notNull().default(1),
  tolerance: real("tolerance"),
  contentHash: varchar("content_hash", { length: 64 }).notNull().unique(),
  validationStatus: questionValidationStatusEnum("validation_status").notNull().default("NEEDS_REVIEW"),
  validationIssuesJson: jsonb("validation_issues_json"),
  source: questionSourceEnum("source").notNull().default("GEMINI"),
  version: integer("version").notNull().default(1),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  topicStatusDifficultyIdx: index("question_bank_topic_status_difficulty_idx").on(
    table.roadmapNodeId,
    table.validationStatus,
    table.difficulty,
  ),
  typeIdx: index("question_bank_type_idx").on(table.questionType),
  marksPositive: check("question_bank_marks_positive", sql`${table.marks} > 0`),
}));

export const assessments = pgTable("assessments", {
  id: uuid("id").primaryKey().defaultRandom(),
  roadmapNodeId: uuid("roadmap_node_id").notNull().references(() => roadmapNodes.id, { onDelete: "restrict" }),
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description"),
  difficulty: difficultyLevelEnum("difficulty"),
  examMode: examModeEnum("exam_mode").notNull().default("FORMAL"),
  timeLimitSeconds: integer("time_limit_seconds"),
  negativeMarks: real("negative_marks").notNull().default(0),
  passingPercentage: integer("passing_percentage").notNull().default(50),
  proctoringEnabled: boolean("proctoring_enabled").notNull().default(false),
  shuffleQuestions: boolean("shuffle_questions").notNull().default(true),
  isPublished: boolean("is_published").notNull().default(true),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  topicPublishedIdx: index("assessments_topic_published_idx").on(table.roadmapNodeId, table.isPublished),
  negativeMarksNonNegative: check("assessments_negative_marks_non_negative", sql`${table.negativeMarks} >= 0`),
}));

export const assessmentQuestions = pgTable("assessment_questions", {
  id: uuid("id").primaryKey().defaultRandom(),
  assessmentId: uuid("assessment_id").notNull().references(() => assessments.id, { onDelete: "cascade" }),
  questionId: uuid("question_id").notNull().references(() => questionBank.id, { onDelete: "restrict" }),
  sortOrder: integer("sort_order").notNull().default(0),
}, (table) => ({
  assessmentQuestionUnique: unique("assessment_questions_unique").on(table.assessmentId, table.questionId),
  assessmentOrderIdx: index("assessment_questions_order_idx").on(table.assessmentId, table.sortOrder),
}));

export const assessmentAttempts = pgTable("assessment_attempts", {
  id: uuid("id").primaryKey().defaultRandom(),
  assessmentId: uuid("assessment_id").notNull().references(() => assessments.id, { onDelete: "cascade" }),
  studentProfileId: uuid("student_profile_id").notNull().references(() => studentProfiles.id, { onDelete: "cascade" }),
  roadmapNodeId: uuid("roadmap_node_id").notNull().references(() => roadmapNodes.id, { onDelete: "restrict" }),
  questionOrderJson: jsonb("question_order_json").notNull(),
  visitedQuestionIdsJson: jsonb("visited_question_ids_json").notNull().default(sql`'[]'::jsonb`),
  markedReviewIdsJson: jsonb("marked_review_ids_json").notNull().default(sql`'[]'::jsonb`),
  proctoringConsentAt: timestamp("proctoring_consent_at", { withTimezone: true }),
  proctoringEventsJson: jsonb("proctoring_events_json").notNull().default(sql`'[]'::jsonb`),
  status: assessmentAttemptStatusEnum("status").notNull().default("IN_PROGRESS"),
  totalMarks: real("total_marks").notNull().default(0),
  score: real("score"),
  percentage: real("percentage"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  studentStartedIdx: index("assessment_attempts_student_started_idx").on(table.studentProfileId, table.startedAt),
  studentTopicIdx: index("assessment_attempts_student_topic_idx").on(table.studentProfileId, table.roadmapNodeId),
  assessmentIdx: index("assessment_attempts_assessment_idx").on(table.assessmentId),
}));

export const assessmentResponses = pgTable("assessment_responses", {
  id: uuid("id").primaryKey().defaultRandom(),
  attemptId: uuid("attempt_id").notNull().references(() => assessmentAttempts.id, { onDelete: "cascade" }),
  questionId: uuid("question_id").notNull().references(() => questionBank.id, { onDelete: "restrict" }),
  studentAnswerJson: jsonb("student_answer_json").notNull(),
  isCorrect: boolean("is_correct"),
  marksAwarded: real("marks_awarded").notNull().default(0),
  evaluationMethod: varchar("evaluation_method", { length: 40 }).notNull().default("PENDING"),
  feedback: text("feedback"),
  answeredAt: timestamp("answered_at", { withTimezone: true }).notNull().defaultNow(),
  evaluatedAt: timestamp("evaluated_at", { withTimezone: true }),
}, (table) => ({
  attemptQuestionUnique: unique("assessment_responses_attempt_question_unique").on(table.attemptId, table.questionId),
  attemptIdx: index("assessment_responses_attempt_idx").on(table.attemptId),
}));

/* =========================================================================
   AI Chatbot Conversations & Messages
   ========================================================================= */

export const chatConversations = pgTable("chat_conversations", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentProfileId: uuid("student_profile_id").notNull().references(() => studentProfiles.id, { onDelete: "cascade" }),
  roadmapNodeId: uuid("roadmap_node_id").references(() => roadmapNodes.id, { onDelete: "set null" }),
  title: varchar("title", { length: 160 }).notNull().default("New conversation"),
  contextType: varchar("context_type", { length: 40 }).notNull().default("GENERAL"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  studentUpdatedIdx: index("chat_conversations_student_updated_idx").on(table.studentProfileId, table.updatedAt),
}));

export const chatMessages = pgTable("chat_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  conversationId: uuid("conversation_id").notNull().references(() => chatConversations.id, { onDelete: "cascade" }),
  role: chatRoleEnum("role").notNull(),
  content: text("content").notNull(),
  metadataJson: jsonb("metadata_json"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  conversationCreatedIdx: index("chat_messages_conversation_created_idx").on(table.conversationId, table.createdAt),
}));

/* =========================================================================
   AI Mock Interview Sessions & Turns
   ========================================================================= */

export const interviewSessions = pgTable("interview_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentProfileId: uuid("student_profile_id").notNull().references(() => studentProfiles.id, { onDelete: "cascade" }),
  roadmapNodeId: uuid("roadmap_node_id").references(() => roadmapNodes.id, { onDelete: "set null" }),
  roleTarget: varchar("role_target", { length: 160 }).notNull(),
  interviewType: interviewTypeEnum("interview_type").notNull().default("MIXED"),
  difficulty: difficultyLevelEnum("difficulty").notNull().default("MEDIUM"),
  status: interviewSessionStatusEnum("status").notNull().default("ACTIVE"),
  summaryJson: jsonb("summary_json"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  studentCreatedIdx: index("interview_sessions_student_created_idx").on(table.studentProfileId, table.createdAt),
}));

export const interviewTurns = pgTable("interview_turns", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionId: uuid("session_id").notNull().references(() => interviewSessions.id, { onDelete: "cascade" }),
  turnOrder: integer("turn_order").notNull(),
  questionText: text("question_text").notNull(),
  questionKind: interviewTurnKindEnum("question_kind").notNull().default("TECHNICAL"),
  studentAnswer: text("student_answer"),
  evaluationJson: jsonb("evaluation_json"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  answeredAt: timestamp("answered_at", { withTimezone: true }),
}, (table) => ({
  sessionOrderUnique: unique("interview_turns_session_order_unique").on(table.sessionId, table.turnOrder),
  sessionIdx: index("interview_turns_session_idx").on(table.sessionId),
}));

/* =========================================================================
   AI Usage & Operational Audit Telemetry (no prompts, PII, or credentials)
   ========================================================================= */

export const aiUsageLogs = pgTable("ai_usage_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  feature: varchar("feature", { length: 64 }).notNull(),
  model: varchar("model", { length: 120 }).notNull(),
  studentProfileId: uuid("student_profile_id").references(() => studentProfiles.id, { onDelete: "set null" }),
  status: aiUsageStatusEnum("status").notNull(),
  promptTokens: integer("prompt_tokens"),
  outputTokens: integer("output_tokens"),
  totalTokens: integer("total_tokens"),
  durationMs: integer("duration_ms").notNull().default(0),
  errorCode: varchar("error_code", { length: 64 }),
  requestId: varchar("request_id", { length: 64 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  featureCreatedIdx: index("ai_usage_logs_feature_created_idx").on(table.feature, table.createdAt),
  studentCreatedIdx: index("ai_usage_logs_student_created_idx").on(table.studentProfileId, table.createdAt),
}));

/* =========================================================================
   Coding Practice Problem Bank & Student Submissions
   ========================================================================= */

export const codingProblems = pgTable("coding_problems", {
  id: uuid("id").primaryKey().defaultRandom(),
  roadmapNodeId: uuid("roadmap_node_id").notNull().references(() => roadmapNodes.id, { onDelete: "restrict" }),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  title: varchar("title", { length: 180 }).notNull(),
  difficulty: difficultyLevelEnum("difficulty").notNull().default("EASY"),
  description: text("description").notNull(),
  constraints: text("constraints"),
  examplesJson: jsonb("examples_json").notNull().default(sql`'[]'::jsonb`),
  starterCodeJson: jsonb("starter_code_json").notNull().default(sql`'{}'::jsonb`),
  hintsJson: jsonb("hints_json").notNull().default(sql`'[]'::jsonb`),
  expectedComplexity: varchar("expected_complexity", { length: 120 }),
  isPublished: boolean("is_published").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  topicDiffIdx: index("coding_problems_topic_diff_idx").on(table.roadmapNodeId, table.difficulty),
}));

export const codingSubmissions = pgTable("coding_submissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentProfileId: uuid("student_profile_id").notNull().references(() => studentProfiles.id, { onDelete: "cascade" }),
  problemId: uuid("problem_id").references(() => codingProblems.id, { onDelete: "set null" }),
  roadmapNodeId: uuid("roadmap_node_id").references(() => roadmapNodes.id, { onDelete: "set null" }),
  language: varchar("language", { length: 40 }).notNull(),
  sourceCode: text("source_code").notNull(),
  status: codingSubmissionStatusEnum("status").notNull().default("SAVED_PENDING_SANDBOX"),
  aiReviewJson: jsonb("ai_review_json"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  studentSubmittedIdx: index("coding_submissions_student_submitted_idx").on(table.studentProfileId, table.submittedAt),
  problemIdx: index("coding_submissions_problem_idx").on(table.problemId),
}));

/* =========================================================================
   Company Preparation Profiles & Student Progress
   ========================================================================= */

export const companyProfiles = pgTable("company_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  roadmapNodeId: uuid("roadmap_node_id").notNull().unique().references(() => roadmapNodes.id, { onDelete: "restrict" }),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  industry: varchar("industry", { length: 120 }).notNull(),
  overview: text("overview").notNull(),
  hiringPattern: text("hiring_pattern").notNull(),
  difficulty: difficultyLevelEnum("difficulty").notNull().default("MEDIUM"),
  focusAreasJson: jsonb("focus_areas_json").notNull().default(sql`'[]'::jsonb`),
  roundsJson: jsonb("rounds_json").notNull().default(sql`'[]'::jsonb`),
  checklistJson: jsonb("checklist_json").notNull().default(sql`'[]'::jsonb`),
  resourcesJson: jsonb("resources_json").notNull().default(sql`'[]'::jsonb`),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const companyPrepProgress = pgTable("company_prep_progress", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentProfileId: uuid("student_profile_id").notNull().references(() => studentProfiles.id, { onDelete: "cascade" }),
  companyProfileId: uuid("company_profile_id").notNull().references(() => companyProfiles.id, { onDelete: "cascade" }),
  itemKey: varchar("item_key", { length: 120 }).notNull(),
  isCompleted: boolean("is_completed").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  studentCompanyItemUnique: unique("company_prep_progress_unique").on(
    table.studentProfileId,
    table.companyProfileId,
    table.itemKey,
  ),
  studentCompanyIdx: index("company_prep_progress_student_company_idx").on(
    table.studentProfileId,
    table.companyProfileId,
  ),
}));

/* =========================================================================
   Real Database-Backed Achievements
   ========================================================================= */

export const achievementDefinitions = pgTable("achievement_definitions", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  title: varchar("title", { length: 160 }).notNull(),
  description: text("description").notNull(),
  category: varchar("category", { length: 60 }).notNull(),
  icon: varchar("icon", { length: 40 }).notNull().default("achievement"),
  metricKey: varchar("metric_key", { length: 64 }).notNull(),
  threshold: integer("threshold").notNull().default(1),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const studentAchievements = pgTable("student_achievements", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentProfileId: uuid("student_profile_id").notNull().references(() => studentProfiles.id, { onDelete: "cascade" }),
  achievementId: uuid("achievement_id").notNull().references(() => achievementDefinitions.id, { onDelete: "cascade" }),
  unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  studentAchievementUnique: unique("student_achievements_unique").on(
    table.studentProfileId,
    table.achievementId,
  ),
  studentIdx: index("student_achievements_student_idx").on(table.studentProfileId),
}));
