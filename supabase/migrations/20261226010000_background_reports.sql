-- Migration: Durable Background Report Jobs & Verified AI Reports
-- Preserves strict per-client RLS isolation and prevents duplicate/race report creation.

CREATE TABLE IF NOT EXISTS public.dataset_report_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_id UUID NOT NULL UNIQUE REFERENCES public.datasets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lang TEXT NOT NULL DEFAULT 'en' CHECK (lang IN ('en', 'ar')),
  skipped_row_count INTEGER NOT NULL DEFAULT 0 CHECK (skipped_row_count >= 0),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'generating', 'ready', 'failed')),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts BETWEEN 1 AND 20),
  lease_token UUID,
  lease_expires_at TIMESTAMPTZ,
  provider TEXT,
  model_name TEXT,
  last_error TEXT,
  queued_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_dataset_report_jobs_user_dataset
  ON public.dataset_report_jobs (user_id, dataset_id);

CREATE INDEX IF NOT EXISTS idx_dataset_report_jobs_status_lease
  ON public.dataset_report_jobs (status, lease_expires_at);

CREATE TABLE IF NOT EXISTS public.dataset_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_id UUID NOT NULL UNIQUE REFERENCES public.datasets(id) ON DELETE CASCADE,
  job_id UUID NOT NULL UNIQUE REFERENCES public.dataset_report_jobs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lang TEXT NOT NULL DEFAULT 'en' CHECK (lang IN ('en', 'ar')),
  provider TEXT NOT NULL CHECK (provider IN ('gemini', 'ollama')),
  model_name TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  verified_facts JSONB NOT NULL DEFAULT '{}'::jsonb,
  sections JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_row_refs JSONB NOT NULL DEFAULT '[]'::jsonb,
  tools_used JSONB NOT NULL DEFAULT '[]'::jsonb,
  validation_passed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_dataset_reports_user_dataset
  ON public.dataset_reports (user_id, dataset_id);

ALTER TABLE public.dataset_report_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dataset_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "report_jobs_select_own" ON public.dataset_report_jobs;
CREATE POLICY "report_jobs_select_own" ON public.dataset_report_jobs
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "report_jobs_insert_own" ON public.dataset_report_jobs;
CREATE POLICY "report_jobs_insert_own" ON public.dataset_report_jobs
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "report_jobs_update_own" ON public.dataset_report_jobs;
CREATE POLICY "report_jobs_update_own" ON public.dataset_report_jobs
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "report_jobs_delete_own" ON public.dataset_report_jobs;
CREATE POLICY "report_jobs_delete_own" ON public.dataset_report_jobs
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "reports_select_own" ON public.dataset_reports;
CREATE POLICY "reports_select_own" ON public.dataset_reports
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "reports_insert_own" ON public.dataset_reports;
CREATE POLICY "reports_insert_own" ON public.dataset_reports
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "reports_update_own" ON public.dataset_reports;
CREATE POLICY "reports_update_own" ON public.dataset_reports
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "reports_delete_own" ON public.dataset_reports;
CREATE POLICY "reports_delete_own" ON public.dataset_reports
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.dataset_report_jobs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.dataset_reports TO authenticated;

CREATE OR REPLACE FUNCTION public.touch_report_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := timezone('utc', now());
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dataset_report_jobs_updated_at ON public.dataset_report_jobs;
CREATE TRIGGER trg_dataset_report_jobs_updated_at
  BEFORE UPDATE ON public.dataset_report_jobs
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_report_updated_at();

DROP TRIGGER IF EXISTS trg_dataset_reports_updated_at ON public.dataset_reports;
CREATE TRIGGER trg_dataset_reports_updated_at
  BEFORE UPDATE ON public.dataset_reports
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_report_updated_at();

CREATE OR REPLACE FUNCTION public.claim_dataset_report_job(
  p_dataset_id UUID,
  p_user_id UUID,
  p_lease_token UUID,
  p_lease_seconds INTEGER DEFAULT 90
)
RETURNS TABLE (
  claimed BOOLEAN,
  job_id UUID,
  dataset_id UUID,
  user_id UUID,
  lang TEXT,
  skipped_row_count INTEGER,
  status TEXT,
  attempt_count INTEGER,
  max_attempts INTEGER,
  lease_token UUID,
  lease_expires_at TIMESTAMPTZ,
  last_error TEXT
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_job public.dataset_report_jobs%ROWTYPE;
  v_now TIMESTAMPTZ := timezone('utc', now());
  v_lease_secs INTEGER := GREATEST(30, LEAST(300, COALESCE(p_lease_seconds, 90)));
BEGIN
  SELECT j.*
    INTO v_job
    FROM public.dataset_report_jobs AS j
   WHERE j.dataset_id = p_dataset_id
     AND j.user_id = p_user_id
   FOR UPDATE SKIP LOCKED;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_job.status IN ('ready', 'failed') THEN
    RETURN QUERY SELECT
      false, v_job.id, v_job.dataset_id, v_job.user_id, v_job.lang,
      v_job.skipped_row_count, v_job.status, v_job.attempt_count, v_job.max_attempts,
      v_job.lease_token, v_job.lease_expires_at, v_job.last_error;
    RETURN;
  END IF;

  IF v_job.status = 'generating' AND v_job.lease_expires_at IS NOT NULL AND v_job.lease_expires_at > v_now THEN
    RETURN QUERY SELECT
      false, v_job.id, v_job.dataset_id, v_job.user_id, v_job.lang,
      v_job.skipped_row_count, v_job.status, v_job.attempt_count, v_job.max_attempts,
      v_job.lease_token, v_job.lease_expires_at, v_job.last_error;
    RETURN;
  END IF;

  IF v_job.attempt_count >= v_job.max_attempts THEN
    UPDATE public.dataset_report_jobs AS j
       SET status = 'failed',
           lease_token = NULL,
           lease_expires_at = NULL,
           last_error = COALESCE(j.last_error, 'Background generation was interrupted and reached the automatic retry limit.')
     WHERE j.id = v_job.id
     RETURNING * INTO v_job;

    RETURN QUERY SELECT
      false, v_job.id, v_job.dataset_id, v_job.user_id, v_job.lang,
      v_job.skipped_row_count, v_job.status, v_job.attempt_count, v_job.max_attempts,
      v_job.lease_token, v_job.lease_expires_at, v_job.last_error;
    RETURN;
  END IF;

  UPDATE public.dataset_report_jobs AS j
     SET status = 'generating',
         attempt_count = j.attempt_count + 1,
         lease_token = p_lease_token,
         lease_expires_at = v_now + make_interval(secs => v_lease_secs),
         started_at = COALESCE(j.started_at, v_now),
         last_error = NULL
   WHERE j.id = v_job.id
   RETURNING * INTO v_job;

  RETURN QUERY SELECT
    true, v_job.id, v_job.dataset_id, v_job.user_id, v_job.lang,
    v_job.skipped_row_count, v_job.status, v_job.attempt_count, v_job.max_attempts,
    v_job.lease_token, v_job.lease_expires_at, v_job.last_error;
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_dataset_report_job(UUID, UUID, UUID, INTEGER) TO authenticated;
