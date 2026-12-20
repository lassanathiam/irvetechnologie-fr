ALTER TABLE public.rendezvous
  ADD COLUMN IF NOT EXISTS passage_origine_id uuid REFERENCES public.rendezvous(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS passage_charge text;
ALTER TABLE public.rendezvous DROP CONSTRAINT IF EXISTS rendezvous_passage_charge_check;
ALTER TABLE public.rendezvous ADD CONSTRAINT rendezvous_passage_charge_check CHECK (passage_charge IS NULL OR passage_charge IN ('a_facturer','a_notre_charge'));
CREATE INDEX IF NOT EXISTS rendezvous_passage_origine_idx ON public.rendezvous (passage_origine_id) WHERE passage_origine_id IS NOT NULL;
