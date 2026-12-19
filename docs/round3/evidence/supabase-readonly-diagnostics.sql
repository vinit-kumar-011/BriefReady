-- BriefReady Stage 10E.0 — READ-ONLY Supabase schema diagnostics
-- Safe for Supabase SQL Editor / psql with catalog access. Do not paste credentials or row data.
-- This checks metadata only: no application tables are selected, changed, or exposed.
-- Expected local migrations: 202612100001_contract.sql (Round 2 base) and
-- 202612180001_round3.sql (Round 3 additive baseline + adaptive RPCs) and
-- 202612180002_adaptive_acceptance_provenance.sql (forward lifecycle correction).
BEGIN;
SET TRANSACTION READ ONLY;

-- 1) Migration ledger: emits only booleans. Supabase versions are matched as text.
DO $migration_check$
DECLARE
  ledger regclass := to_regclass('supabase_migrations.schema_migrations');
  r2 boolean := false;
  r3 boolean := false;
BEGIN
  IF ledger IS NULL THEN
    RAISE NOTICE 'Migration ledger supabase_migrations.schema_migrations: NOT FOUND/NOT VISIBLE; local SQL files cannot prove deployed migration state.';
  ELSE
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM %s WHERE version::text = $1)', ledger)
      INTO r2 USING '202612100001';
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM %s WHERE version::text = $1)', ledger)
      INTO r3 USING '202612180001';
    RAISE NOTICE 'Migration version 202612100001 (Round 2 base) recorded: %', r2;
    RAISE NOTICE 'Migration version 202612180001 (Round 3 additive) recorded: %', r3;
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM %s WHERE version::text = $1)', ledger)
      INTO r3 USING '202612180002';
    RAISE NOTICE 'Migration version 202612180002 (accepted-response provenance) recorded: %', r3;
  END IF;
END
$migration_check$;

-- 2) Required tables/columns (names/types only; no row contents).
WITH expected(table_name, column_name) AS (VALUES
  ('jobs','id'), ('jobs','owner_id'), ('jobs','title'), ('jobs','scope_revision'), ('jobs','doc_revision'),
  ('jobs','state'), ('jobs','presentation'), ('jobs','compiled_at'), ('jobs','created_at'), ('jobs','updated_at'),
  ('questionnaires','id'), ('questionnaires','job_id'), ('questionnaires','token_hash'), ('questionnaires','scope_revision'), ('questionnaires','questions'), ('questionnaires','revoked_at'), ('questionnaires','created_at'),
  ('responses','id'), ('responses','questionnaire_id'), ('responses','answers'), ('responses','application_results'), ('responses','review_state'), ('responses','submitted_at'), ('responses','reviewed_at'),
  ('events','id'), ('events','job_id'), ('events','actor_id'), ('events','actor_kind'), ('events','type'), ('events','summary'), ('events','payload'), ('events','scope_revision'), ('events','doc_revision'), ('events','created_at'),
  ('rate_limits','key'), ('rate_limits','window_start'), ('rate_limits','hits'),
  ('scope_baselines','id'), ('scope_baselines','job_id'), ('scope_baselines','version'), ('scope_baselines','label'), ('scope_baselines','scope_revision'), ('scope_baselines','doc_revision'), ('scope_baselines','snapshot'), ('scope_baselines','created_at')
)
SELECT e.table_name, e.column_name,
       CASE WHEN c.column_name IS NULL THEN 'MISSING' ELSE 'present' END AS status,
       c.data_type, c.udt_name
FROM expected e
LEFT JOIN information_schema.columns c
  ON c.table_schema = 'public' AND c.table_name = e.table_name AND c.column_name = e.column_name
ORDER BY e.table_name, e.column_name;

-- 3) Round 2 prerequisites and Round 3 baseline table; expected RLS enabled.
WITH expected(table_name) AS (VALUES
  ('jobs'), ('questionnaires'), ('responses'), ('events'), ('rate_limits'), ('scope_baselines')
)
SELECT e.table_name,
       (to_regclass('public.' || e.table_name) IS NOT NULL) AS table_present,
       COALESCE(c.relrowsecurity, false) AS rls_enabled,
       COALESCE(c.relforcerowsecurity, false) AS force_rls
FROM expected e
LEFT JOIN pg_class c ON c.oid = to_regclass('public.' || e.table_name)
ORDER BY e.table_name;

-- 4) Relevant indexes/constraints. The three Round 2 indexes and the two
-- baseline unique constraints/indexes are expected. No application rows read.
WITH expected(object_name, object_kind) AS (VALUES
  ('jobs_owner_idx','index'),
  ('questionnaires_job_idx','index'),
  ('one_nonrevoked_questionnaire','index'),
  ('events_job_idx','index'),
  ('scope_baselines_job_version_key','constraint'),
  ('scope_baselines_job_revisions_key','constraint')
)
SELECT e.object_name, e.object_kind,
       CASE WHEN e.object_kind = 'index' THEN to_regclass('public.' || e.object_name) IS NOT NULL
            ELSE EXISTS (SELECT 1 FROM pg_constraint x WHERE x.conname = e.object_name AND x.conrelid = to_regclass('public.scope_baselines'))
       END AS present
FROM expected e
ORDER BY e.object_kind, e.object_name;

-- 4b) Essential Round 2 primary/foreign/unique constraints and the Round 3
-- baseline foreign/unique constraints (names only; no application data).
WITH expected(table_name, constraint_name) AS (VALUES
  ('jobs','jobs_pkey'), ('jobs','jobs_owner_id_fkey'),
  ('questionnaires','questionnaires_pkey'), ('questionnaires','questionnaires_job_id_fkey'), ('questionnaires','questionnaires_token_hash_key'),
  ('responses','responses_pkey'), ('responses','responses_questionnaire_id_fkey'), ('responses','responses_questionnaire_id_key'),
  ('events','events_pkey'), ('events','events_job_id_fkey'),
  ('rate_limits','rate_limits_pkey'),
  ('scope_baselines','scope_baselines_pkey'), ('scope_baselines','scope_baselines_job_id_fkey'),
  ('scope_baselines','scope_baselines_job_version_key'), ('scope_baselines','scope_baselines_job_revisions_key')
)
SELECT e.table_name, e.constraint_name,
       EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conrelid = to_regclass('public.' || e.table_name) AND c.conname = e.constraint_name) AS present
FROM expected e
ORDER BY e.table_name, e.constraint_name;

-- 5) Required functions with exact argument signatures and return types.
WITH expected(signature) AS (VALUES
  ('public.br_event(uuid,uuid,text,text,text,jsonb)'),
  ('public.br_create_job(uuid,uuid,text,jsonb)'),
  ('public.br_apply_scope(uuid,uuid,integer,jsonb,text,text,boolean)'),
  ('public.br_edit_presentation(uuid,uuid,integer,text,jsonb)'),
  ('public.br_publish(uuid,uuid,integer,text,jsonb)'),
  ('public.br_revoke(uuid,uuid,uuid)'),
  ('public.br_submit(text,jsonb)'),
  ('public.br_review(uuid,uuid,uuid,integer,text,jsonb,jsonb)'),
  ('public.br_rate_limit(text,integer)'),
  ('public.br_create_baseline(uuid,uuid,integer,integer,text,jsonb)'),
  ('public.br_publish_next(uuid,uuid,integer,uuid,text,jsonb)')
)
SELECT e.signature, p.oid::regprocedure AS found_signature,
       CASE WHEN p.oid IS NULL THEN 'MISSING' ELSE 'present' END AS status,
       CASE WHEN p.oid IS NULL THEN NULL ELSE pg_get_function_result(p.oid) END AS return_type,
       CASE WHEN p.oid IS NULL THEN NULL ELSE p.prosecdef END AS security_definer
FROM expected e
LEFT JOIN pg_proc p ON p.oid = to_regprocedure(e.signature)
ORDER BY e.signature;

-- 5b) The new publication transaction must bind accepted continuation to the
-- exact response id and the current resulting scope revision. Return booleans only.
SELECT to_regprocedure('public.br_publish_next(uuid,uuid,integer,uuid,text,jsonb)') IS NOT NULL
       AND position('response_accepted' in pg_get_functiondef(to_regprocedure('public.br_publish_next(uuid,uuid,integer,uuid,text,jsonb)'))) > 0
       AND position('responseId' in pg_get_functiondef(to_regprocedure('public.br_publish_next(uuid,uuid,integer,uuid,text,jsonb)'))) > 0
       AND position('e.scope_revision = j.scope_revision' in pg_get_functiondef(to_regprocedure('public.br_publish_next(uuid,uuid,integer,uuid,text,jsonb)'))) > 0
       AS br_publish_next_has_acceptance_provenance_guard;

-- 6) RLS policy metadata only. The shipped migrations intentionally define no
-- direct client policies: application data is accessed via verified server routes
-- and service_role. This query lists policy names/roles/commands, not expressions.
SELECT schemaname, tablename, policyname, permissive, roles, cmd
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('jobs','questionnaires','responses','events','rate_limits','scope_baselines')
ORDER BY tablename, policyname;

-- 7) Effective role checks. Expected: service_role has the required table/RPC
-- privileges; anon/authenticated do not have direct application table/RPC access.
WITH app_tables(table_name, round3) AS (VALUES
  ('jobs',false), ('questionnaires',false), ('responses',false), ('events',false), ('rate_limits',false), ('scope_baselines',true)
), roles(role_name, service) AS (VALUES ('service_role',true), ('anon',false), ('authenticated',false)),
privileges(privilege_name) AS (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'))
SELECT r.role_name, t.table_name, p.privilege_name,
       CASE WHEN r.service THEN (NOT t.round3 OR p.privilege_name IN ('SELECT','INSERT')) ELSE false END AS expected,
       CASE WHEN to_regclass('public.' || t.table_name) IS NULL THEN false
            ELSE has_table_privilege(r.role_name, to_regclass('public.' || t.table_name), p.privilege_name) END AS actual
FROM app_tables t CROSS JOIN roles r CROSS JOIN privileges p
ORDER BY t.table_name, r.role_name, p.privilege_name;

WITH expected(signature) AS (VALUES
  ('public.br_event(uuid,uuid,text,text,text,jsonb)'),
  ('public.br_create_job(uuid,uuid,text,jsonb)'),
  ('public.br_apply_scope(uuid,uuid,integer,jsonb,text,text,boolean)'),
  ('public.br_edit_presentation(uuid,uuid,integer,text,jsonb)'),
  ('public.br_publish(uuid,uuid,integer,text,jsonb)'),
  ('public.br_revoke(uuid,uuid,uuid)'),
  ('public.br_submit(text,jsonb)'),
  ('public.br_review(uuid,uuid,uuid,integer,text,jsonb,jsonb)'),
  ('public.br_rate_limit(text,integer)'),
  ('public.br_create_baseline(uuid,uuid,integer,integer,text,jsonb)'),
  ('public.br_publish_next(uuid,uuid,integer,uuid,text,jsonb)')
), roles(role_name, expected) AS (VALUES
  ('service_role',true), ('anon',false), ('authenticated',false)
)
SELECT r.role_name, e.signature, r.expected,
       CASE WHEN to_regprocedure(e.signature) IS NULL THEN false
            ELSE has_function_privilege(r.role_name, to_regprocedure(e.signature), 'EXECUTE') END AS actual,
       CASE WHEN to_regprocedure(e.signature) IS NULL THEN false ELSE EXISTS (
         SELECT 1 FROM pg_proc p, aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
         WHERE p.oid = to_regprocedure(e.signature) AND a.grantee = 0 AND a.privilege_type = 'EXECUTE'
       ) END AS public_role_execute
FROM expected e CROSS JOIN roles r
ORDER BY e.signature, r.role_name;

-- 8) Round 2 prerequisite: auth.users reference exists; schema migration files
-- must also be checked in the repository/deployment pipeline. No Auth data read.
SELECT to_regclass('auth.users') IS NOT NULL AS auth_users_relation_present,
       to_regclass('public.jobs') IS NOT NULL AS round2_jobs_table_present,
       to_regclass('public.scope_baselines') IS NOT NULL AS round3_baseline_table_present;

ROLLBACK;
