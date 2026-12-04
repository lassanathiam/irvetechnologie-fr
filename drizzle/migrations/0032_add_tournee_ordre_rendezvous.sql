ALTER TABLE public.rendezvous
  ADD COLUMN IF NOT EXISTS tournee_id UUID,
  ADD COLUMN IF NOT EXISTS tournee_ordre INTEGER;

CREATE INDEX IF NOT EXISTS idx_rendezvous_tournee_id
  ON public.rendezvous (tournee_id)
  WHERE tournee_id IS NOT NULL;