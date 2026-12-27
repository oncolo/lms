-- Drop old views first
DROP VIEW IF EXISTS users;
DROP VIEW IF EXISTS courses;
DROP VIEW IF EXISTS enrollments;
DROP VIEW IF EXISTS lessons;
DROP VIEW IF EXISTS questions;
DROP VIEW IF EXISTS progress;
DROP VIEW IF EXISTS attempts;
DROP VIEW IF EXISTS certificates;
DROP VIEW IF EXISTS live_classes;
DROP VIEW IF EXISTS consults;
DROP VIEW IF EXISTS sessions;
DROP VIEW IF EXISTS files;
DROP VIEW IF EXISTS settings;

-- Users
CREATE VIEW users AS
SELECT
  id,
  json->>'name' AS name,
  json->>'email' AS email,
  json->>'phone' AS phone,
  json->>'role' AS role,
  json->>'type' AS type,
  json->>'org' AS org,
  json->>'team' AS team,
  (json->>'verified')::boolean AS verified,
  json->>'createdAt' AS created_at
FROM docs WHERE type='user';

-- Courses
CREATE VIEW courses AS
SELECT
  id,
  json->>'title' AS title,
  json->>'kind' AS kind,
  (json->>'price')::numeric AS price,
  (json->>'published')::boolean AS published,
  (json->>'emi')::boolean AS emi,
  json->>'createdAt' AS created_at
FROM docs WHERE type='course';

-- Enrollments
CREATE VIEW enrollments AS
SELECT
  id,
  json->>'uid' AS user_id,
  json->>'course' AS course_id,
  json->>'status' AS status,
  json->>'payMethod' AS pay_method,
  json->>'txRef' AS tx_ref,
  json->>'amount' AS amount,
  json->>'paidAt' AS paid_at,
  json->>'reviewedBy' AS reviewed_by,
  json->>'reviewedAt' AS reviewed_at,
  json->>'adminNote' AS admin_note
FROM docs WHERE type='enroll';

-- Lessons
CREATE VIEW lessons AS
SELECT
  id,
  json->>'course' AS course_id,
  (json->>'module')::int AS module,
  json->>'title' AS title,
  json->>'topic' AS topic,
  json->>'subTopic' AS sub_topic,
  (json->>'order')::int AS "order",
  json->>'docUrl' AS doc_url,
  json->>'createdAt' AS created_at
FROM docs WHERE type='lesson';

-- Questions
CREATE VIEW questions AS
SELECT
  id,
  json->>'scope' AS scope,
  json->>'text' AS question_text,
  (json->>'answer')::int AS answer_index,
  json->>'source' AS source,
  json->>'createdAt' AS created_at
FROM docs WHERE type='question';

-- Progress
CREATE VIEW progress AS
SELECT
  id,
  json->>'uid' AS user_id,
  json->>'course' AS course_id,
  json->>'lesson' AS lesson_id,
  (json->>'watched')::boolean AS watched,
  (json->>'passed')::boolean AS passed
FROM docs WHERE type='progress';

-- Attempts
CREATE VIEW attempts AS
SELECT
  id,
  json->>'uid' AS user_id,
  json->>'course' AS course_id,
  (json->>'k')::int AS exam_number,
  (json->>'score')::int AS score,
  (json->>'timedOut')::boolean AS timed_out,
  to_timestamp((json->>'startedAt')::bigint/1000) AS started_at,
  to_timestamp((json->>'submittedAt')::bigint/1000) AS submitted_at
FROM docs WHERE type='attempt';

-- Certificates
CREATE VIEW certificates AS
SELECT
  id,
  json->>'uid' AS user_id,
  json->>'course' AS course_id,
  json->>'serial' AS serial,
  (json->>'score')::int AS score,
  json->>'date' AS date
FROM docs WHERE type='cert';

-- Live Classes
CREATE VIEW live_classes AS
SELECT
  id,
  json->>'course' AS course_id,
  json->>'title' AS title,
  json->>'type' AS type,
  json->>'status' AS status,
  json->>'when' AS scheduled_at,
  json->>'link' AS link,
  json->>'hostName' AS host_name,
  json->>'note' AS note
FROM docs WHERE type='live_class';

-- Consults
CREATE VIEW consults AS
SELECT
  id,
  json->>'uid' AS user_id,
  json->>'service' AS service,
  json->>'details' AS details,
  json->>'when' AS scheduled_at,
  json->>'status' AS status,
  json->>'note' AS note,
  json->>'link' AS link
FROM docs WHERE type='consult';

-- Sessions
CREATE VIEW sessions AS
SELECT
  id,
  json->>'uid' AS user_id,
  to_timestamp((json->>'exp')::bigint/1000) AS expires_at
FROM docs WHERE type='session';

-- Teachers (instructors)
CREATE VIEW teachers AS
SELECT
  id,
  json->>'name' AS name,
  json->>'email' AS email,
  json->>'phone' AS phone,
  json->>'role' AS role,
  (json->>'verified')::boolean AS verified,
  json->>'createdAt' AS created_at
FROM docs WHERE type='user' AND json->>'role'='instructor';
