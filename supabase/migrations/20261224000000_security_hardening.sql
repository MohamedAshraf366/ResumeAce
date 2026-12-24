-- Security hardening: bound resume payloads and enforce the free-plan
-- resume limit in the database (the client-side check alone is bypassable
-- through the REST API). RLS policies from the initial migration already
-- restrict every row to its owner; this adds abuse limits on top.
-- NOTE: apply to the live Supabase project separately (supabase db push).

ALTER TABLE public.resumes
  ADD CONSTRAINT resumes_title_length CHECK (char_length(title) <= 200) NOT VALID,
  ADD CONSTRAINT resumes_target_role_length
    CHECK (target_role IS NULL OR char_length(target_role) <= 200) NOT VALID,
  ADD CONSTRAINT resumes_content_size CHECK (pg_column_size(content) <= 262144) NOT VALID;

CREATE OR REPLACE FUNCTION public.enforce_resume_limit()
RETURNS TRIGGER AS $$
BEGIN
  IF (SELECT count(*) FROM public.resumes WHERE user_id = NEW.user_id) >= 4 THEN
    RAISE EXCEPTION 'Free plan is limited to 4 resumes';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS enforce_resume_limit ON public.resumes;
CREATE TRIGGER enforce_resume_limit
  BEFORE INSERT ON public.resumes
  FOR EACH ROW EXECUTE FUNCTION public.enforce_resume_limit();
