# Fun2Learn Database Schema

## Document status

- **Implemented foundation:** Users, student profiles, PostgreSQL sessions, roadmap hierarchy and student roadmap progress.
- **Migrations generated:** `0000_striped_reavers.sql` through `0005_tranquil_mesmero.sql`.
- **Roadmap migrations:** Add the taxonomy/progress schema and scope slug uniqueness to each parent.
- **Roadmap inventory:** `Backend/src/data/roadmapInventory.json` is the structured source for supplied labels and count metadata; run `pnpm --filter backend run db:seed-roadmap` to synchronize those labels into PostgreSQL.
- **Proposed:** Remaining learning and assessment entities.
- **Pending dependency:** Roadmap PDF topic hierarchy and AI provider.
- **Not implemented:** Lesson content and server-side completion rules are not present.

## 1. Identity and authorization

### PlacePro mapping fields

`users` includes pending integration fields for:

- `placepro_student_id`
- `placepro_email`
- `placepro_full_name`
- `placepro_status`

`placepro_student_id` is unique. Fun2Learn must not create a second student account or accept a frontend-supplied student identity.

### `users`

Purpose: Authentication identity shared across all modules.

- `id`: UUID, primary key.
- `email`: unique, normalized.
- `password_hash`: nullable for future identity-provider support.
- `status`: active, suspended or deleted.
- `created_at`, `updated_at`, `last_login_at`.

Constraints:

- Unique email.
- Password hash is never exposed by API responses.

### `roles`

- `id`: UUID, primary key.
- `name`: unique, for example student or admin.
- `description`.

### `permissions`

- `id`: UUID, primary key.
- `key`: unique.
- `description`.

### `user_roles`

Many-to-many account/role mapping.

- Composite primary key: `user_id`, `role_id`.

### `role_permissions`

Many-to-many role/permission mapping.

- Composite primary key: `role_id`, `permission_id`.

### `student_profiles`

Purpose: Student-owned learning profile.

- `id`: UUID, primary key.
- `user_id`: unique foreign key to `users`.
- `display_name`, `phone`, optional academic fields.
- `created_at`, `updated_at`.

### `sessions`

- `id`: UUID or opaque random key, primary key.
- `user_id`: foreign key to `users`.
- `session_hash`: stored hash only.
- `expires_at`, `revoked_at`, `created_at`, `last_used_at`.
- `ip_hash` and `user_agent` may be stored only when the security policy requires them.

Index: `(user_id, expires_at)`.

### `password_reset_tokens`

- `id`: UUID, primary key.
- `user_id`: foreign key to `users`.
- `token_hash`: stored hash only.
- `expires_at`, `used_at`, `created_at`.

Index: `(user_id, expires_at)`.

## 2. Learning content

### `learning_domains`

- `id`, `name`, `slug`, `description`, `is_active`.
- Unique `slug`.

### `roadmap_nodes`

Purpose: Hierarchical roadmap and content navigation.

- `id`: UUID, primary key.
- `parent_id`: nullable foreign key to `roadmap_nodes`.
- `node_type`: `ROOT`, `BRANCH`, `DOMAIN`, `COMPANY` or `TOPIC`.
- `title`, `slug`, `description`.
- `sort_order`, `is_published`, `created_at`, `updated_at`.

Constraints/indexes: unique `(parent_id, slug)`; `(parent_id, sort_order)` and `(node_type, is_published)` indexes. Slugs may be reused under different parents. The same hierarchy represents the root, branches, domains, companies and future topics; no duplicate category tables are introduced.

### `roadmap_node_prerequisites`

- `node_id` and `prerequisite_node_id`.
- Composite primary key.
- Constraint prevents a node from referencing itself.

### `topics`

- `id`, `domain_id`, `roadmap_node_id`, `title`, `slug`, `summary`, `difficulty`, `sort_order`, `is_published`.
- Unique `(domain_id, slug)`.

### `lessons`

- `id`, `topic_id`, `title`, `slug`, `lesson_type`, `content_json`, `sort_order`, `estimated_minutes`, `is_published`.
- Unique `(topic_id, slug)`.
- Full lesson content should use structured JSON or relational blocks; no HTML is trusted by default.

## 3. Progress and achievements

### `student_topic_progress`

- `id`, `student_profile_id`, `topic_id`, `status`, `progress_percent`, `started_at`, `completed_at`, `updated_at`.
- Unique `(student_profile_id, topic_id)`.
- Ownership: only the matching student can read or mutate.
- Check progress is from 0 through 100.

### `student_lesson_progress`

- `id`, `student_profile_id`, `lesson_id`, `status`, `progress_percent`, `last_position`, `completed_at`.
- Unique `(student_profile_id, lesson_id)`.

### `roadmap_progress` (implemented)

- `id`: UUID, primary key.
- `student_profile_id`: foreign key to the authenticated student's profile.
- `roadmap_node_id`: foreign key to a roadmap node.
- `status`: `IN_PROGRESS` or `COMPLETED`.
- `started_at`, nullable `completed_at`, `updated_at`.
- Unique `(student_profile_id, roadmap_node_id)` and index `(student_profile_id, status)`.

The current API permits an authenticated student to start a published topic only; it does not mark completion because no learning activity or completion rules exist yet. Progress reads are scoped exclusively to the session's student profile.

### `achievement_definitions`

- `id`, `code`, `title`, `description`, `criteria_json`, `is_active`.
- Unique code.

### `student_achievements`

- `id`, `student_profile_id`, `achievement_id`, `awarded_at`.
- Unique `(student_profile_id, achievement_id)`.

## 4. Question banks and practice

### `question_categories`

- `id`, `name`, `slug`, `question_type`, `is_active`.
- Unique slug.

### `mcq_questions`

- `id`, `category_id`, `topic_id`, `difficulty`, `prompt`, `explanation`, `status`, `created_by`, `updated_at`.
- Index `(category_id, difficulty, status)`.

### `mcq_options`

- `id`, `question_id`, `label`, `content`, `is_correct`, `sort_order`.
- Unique `(question_id, sort_order)`.
- Correctness is never exposed to students in practice or attempts unless the API explicitly reveals it.

### `practice_attempts`

- `id`, `student_profile_id`, `practice_type`, `started_at`, `submitted_at`, `status`, `score`.
- Index `(student_profile_id, started_at)`.

### `practice_attempt_answers`

- `id`, `practice_attempt_id`, `question_id`, `selected_option_id`, `is_correct`, `response_value`, `answered_at`.
- Unique `(practice_attempt_id, question_id)`.
- Correctness is calculated from server-side question data.

## 5. Assessments

### `assessments`

- `id`, `title`, `description`, `assessment_type`, `duration_minutes`, `passing_score`, `status`, `starts_at`, `ends_at`, `created_by`.
- Company-specific assessments use a separate `company_id`.

### `assessment_questions`

- `assessment_id`, `question_id`, `question_type`, `sort_order`, `points`, `snapshot_json`.
- Composite primary key `(assessment_id, question_id)`.
- `snapshot_json` preserves the exact question presented to the student.

### `assessment_attempts`

- `id`, `assessment_id`, `student_profile_id`, `status`, `started_at`, `deadline_at`, `submitted_at`, `score`, `maximum_score`, `attempt_number`.
- Unique `(assessment_id, student_profile_id, attempt_number)`.
- Deadline and submission control are enforced server-side.

### `assessment_attempt_answers`

- `id`, `assessment_attempt_id`, `question_id`, `selected_option_id`, `response_value`, `is_correct`, `points_awarded`, `answered_at`.
- Unique `(assessment_attempt_id, question_id)`.

### `assessment_topic_results`

- `id`, `assessment_attempt_id`, `topic_id`, `maximum_score`, `score`, `percentage`.
- Unique `(assessment_attempt_id, topic_id)`.

## 6. Coding

### `coding_problems`

- `id`, `topic_id`, `title`, `slug`, `statement`, `constraints_json`, `difficulty`, `time_limit_ms`, `memory_limit_mb`, `status`, `created_by`.
- Unique slug.

### `coding_languages`

- `id`, `name`, `slug`, `provider_config_key`, `is_active`.
- Unique slug.

### `coding_test_cases`

- `id`, `problem_id`, `visibility`, `input_data`, `expected_output`, `sort_order`, `is_active`.
- Hidden test cases are never returned to student APIs.
- Input and output should have size limits.

### `coding_submissions`

- `id`, `student_profile_id`, `problem_id`, `language_id`, `source_code`, `status`, `verdict`, `execution_time_ms`, `memory_kb`, `submitted_at`.
- Index `(student_profile_id, submitted_at)`.
- Source code is an owned private record.

### `coding_submission_results`

- `id`, `submission_id`, `test_case_id`, `status`, `execution_time_ms`, `memory_kb`, `stdout`, `stderr`, `message`.
- Individual hidden test identity must not be disclosed.

## 7. Company preparation

### `companies`

- `id`, `name`, `slug`, `description`, `is_active`.
- Unique slug.

### `company_preparation_paths`

- `id`, `company_id`, `title`, `description`, `is_published`.

### `company_path_topics`

- `path_id`, `topic_id`, `sort_order`, `is_required`.
- Composite primary key `(path_id, topic_id)`.

### `student_company_progress`

- `student_profile_id`, `company_id`, `progress_percent`, `started_at`, `updated_at`.
- Composite primary key.

Official company claims must not be stored as verified without source material.

## 8. AI and interviews

### `ai_conversations`

- `id`, `student_profile_id`, `title`, `context_type`, `context_id`, `created_at`, `updated_at`, `status`.
- Index `(student_profile_id, updated_at)`.

### `ai_messages`

- `id`, `conversation_id`, `role`, `content`, `provider`, `model`, `token_usage_json`, `created_at`.
- Index `(conversation_id, created_at)`.

### `ai_usage_records`

- `id`, `student_profile_id`, `provider`, `operation`, `input_tokens`, `output_tokens`, `created_at`.
- Used for quotas and auditing.

### `mock_interviews`

- `id`, `student_profile_id`, `interview_type`, `company_id`, `difficulty`, `status`, `started_at`, `completed_at`, `summary`.
- Company ID is optional.

### `mock_interview_turns`

- `id`, `mock_interview_id`, `turn_number`, `question`, `student_response`, `ai_feedback`, `score`, `created_at`.
- Unique `(mock_interview_id, turn_number)`.

No AI feedback is stored until the provider actually returns it.

## 9. Notifications and audit

### `notifications`

- `id`, `student_profile_id`, `title`, `body`, `type`, `is_read`, `created_at`.

### `admin_audit_events`

- `id`, `actor_user_id`, `action`, `entity_type`, `entity_id`, `metadata_json`, `created_at`.
- Admin actions are immutably timestamped.

## 10. Relationships

- `users` one-to-one `student_profiles`.
- `users` many-to-many `roles` through `user_roles`.
- `roles` many-to-many `permissions` through `role_permissions`.
- `learning_domains` one-to-many `topics`.
- `roadmap_nodes` self-reference through `parent_id`.
- `roadmap_nodes` many-to-many prerequisites through `roadmap_node_prerequisites`.
- `topics` one-to-many `lessons`.
- `student_profiles` many-to-many roadmap nodes/topics through progress tables.
- `practice_attempts` and `assessment_attempts` are student-owned.
- `coding_submissions` belong to students and problems.
- `companies` have preparation paths and optional mock assessments.
- `ai_conversations` and `mock_interviews` belong to students.

## 11. Student isolation

All student-owned queries use one of these conditions:

- `student_profile_id = authenticated_student_profile_id`
- A join that validates the requested attempt or conversation belongs to that student
- A 404 or 403 response for unauthorized access

The frontend may send an ID for navigation, but ownership is never taken from that value.

