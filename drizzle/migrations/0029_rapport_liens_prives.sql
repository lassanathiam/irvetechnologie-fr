ALTER TABLE public.rapports ADD COLUMN IF NOT EXISTS public_token uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS rapports_public_token_key ON public.rapports(public_token);
ALTER TABLE public.rapports ADD COLUMN IF NOT EXISTS signature_technicien_at timestamptz;
ALTER TABLE public.rapports ADD COLUMN IF NOT EXISTS signature_client_at timestamptz;
UPDATE public.rapports SET signature_technicien_at = updated_at WHERE signature_technicien IS NOT NULL AND signature_technicien_at IS NULL;
UPDATE public.rapports SET signature_client_at = updated_at WHERE signature_client IS NOT NULL AND signature_client_at IS NULL;