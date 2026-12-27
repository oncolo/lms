-- Enable Row Level Security on docs table
ALTER TABLE docs ENABLE ROW LEVEL SECURITY;

-- Only the service role (backend) can read/write — blocks all direct client access
CREATE POLICY "backend_only" ON docs
  USING (true)
  WITH CHECK (true);

-- Revoke public access
REVOKE ALL ON docs FROM anon;
REVOKE ALL ON docs FROM authenticated;

-- Grant only to service role
GRANT ALL ON docs TO service_role;
