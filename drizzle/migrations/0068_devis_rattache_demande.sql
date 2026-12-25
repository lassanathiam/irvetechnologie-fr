ALTER TABLE public.devis
  ADD COLUMN demande_id uuid REFERENCES public.demande_requests(id) ON DELETE SET NULL;

CREATE INDEX devis_demande_id_idx ON public.devis (demande_id);

CREATE OR REPLACE FUNCTION public.demande_du_contact(p_email text, p_telephone text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.id
  FROM public.demande_requests r
  WHERE coalesce(r.type_demande, '') <> 'avis'
    AND (
      (nullif(btrim(p_email), '') IS NOT NULL AND lower(btrim(r.email)) = lower(btrim(p_email)))
      OR (
        length(regexp_replace(coalesce(p_telephone, ''), '\D', '', 'g')) >= 9
        AND right(regexp_replace(coalesce(r.telephone, ''), '\D', '', 'g'), 9)
          = right(regexp_replace(p_telephone, '\D', '', 'g'), 9)
      )
    )
  ORDER BY r.created_at DESC
  LIMIT 1
$$;

REVOKE ALL ON FUNCTION public.demande_du_contact(text, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.devis_rattacher_demande()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.demande_id IS NULL THEN
    NEW.demande_id := public.demande_du_contact(NEW.client_email, NEW.client_telephone);
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.devis_rattacher_demande() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER devis_rattacher_demande
  BEFORE INSERT ON public.devis
  FOR EACH ROW EXECUTE FUNCTION public.devis_rattacher_demande();