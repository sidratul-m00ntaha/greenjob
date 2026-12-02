
-- GreenPath: Jobs database migration
-- Initial launch: Only admins can manage job postings.

CREATE TABLE public.jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- Job information
    title TEXT NOT NULL,
    company TEXT NOT NULL,
    location TEXT NOT NULL,
    category TEXT NOT NULL,
    job_type TEXT NOT NULL,
    salary TEXT,
    description TEXT NOT NULL,
    responsibilities TEXT[] NOT NULL DEFAULT '{}',
    requirements TEXT[] NOT NULL DEFAULT '{}',
    tags TEXT[] NOT NULL DEFAULT '{}',
    apply_url TEXT NOT NULL,
    vacancies INTEGER NOT NULL DEFAULT 1
        CHECK (vacancies > 0),
    featured BOOLEAN NOT NULL DEFAULT FALSE,

    -- Job dates
    posted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deadline TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Ownership and origin
    posted_by UUID REFERENCES auth.users(id)
        ON DELETE SET NULL,

    origin TEXT NOT NULL DEFAULT 'manual'
        CHECK (origin IN ('manual', 'aggregated')),

    source JSONB,

    -- Moderation
    review_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (review_status IN (
            'pending',
            'approved',
            'rejected'
        )),

    reviewed_by UUID REFERENCES auth.users(id)
        ON DELETE SET NULL,

    reviewed_at TIMESTAMPTZ,

    -- Require source identification for aggregated jobs
    CONSTRAINT valid_job_source CHECK (
        source IS NULL
        OR jsonb_typeof(source) = 'object'
    ),

    CONSTRAINT aggregated_source_required CHECK (
        origin <> 'aggregated'
        OR (
            source IS NOT NULL
            AND source ? 'id'
            AND source ? 'externalId'
        )
    )
);

-- Indexes for browsing and filtering
CREATE INDEX jobs_status_date_idx
ON public.jobs (review_status, posted_at DESC);

CREATE INDEX jobs_category_idx
ON public.jobs (category);

CREATE INDEX jobs_deadline_idx
ON public.jobs (deadline);

CREATE INDEX jobs_posted_by_idx
ON public.jobs (posted_by);

-- Avoid importing the same external job twice
CREATE UNIQUE INDEX jobs_external_source_unique_idx
ON public.jobs (
    (source ->> 'id'),
    (source ->> 'externalId')
)
WHERE origin = 'aggregated';

-- Automatically update modified timestamps
CREATE FUNCTION public.set_job_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE TRIGGER jobs_updated_at_trigger
BEFORE UPDATE ON public.jobs
FOR EACH ROW
EXECUTE FUNCTION public.set_job_updated_at();

-- Enable Row Level Security
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;

-- Explicit database privileges
REVOKE ALL ON public.jobs
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.jobs
TO anon, authenticated;

GRANT INSERT, UPDATE, DELETE ON public.jobs
TO authenticated;

-- Visitors and users can view approved jobs only
CREATE POLICY "Public can view approved jobs"
ON public.jobs
FOR SELECT
TO anon, authenticated
USING (review_status = 'approved');

-- Only admins can manage all jobs
CREATE POLICY "Admins can manage jobs"
ON public.jobs
FOR ALL
TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
        AND p.role IN ('admin', 'super_admin')
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = (SELECT auth.uid())
        AND p.role IN ('admin', 'super_admin')
    )
);
