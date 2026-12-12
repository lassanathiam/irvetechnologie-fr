ALTER TABLE public.partenaires ADD COLUMN IF NOT EXISTS intervenants text[] NOT NULL DEFAULT '{}';
COMMENT ON COLUMN public.partenaires.intervenants IS 'Personnes travaillant pour ce sous-traitant : un chantier confié à l''une d''elles lui est rattaché automatiquement.';

CREATE OR REPLACE FUNCTION public.cles_intervenant(_nom text, _tech uuid)
RETURNS text[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(array_agg(DISTINCT c) FILTER (WHERE c <> ''), '{}')
  FROM (
    SELECT lower(regexp_replace(translate(coalesce(_nom, ''), 'éèêëàâäîïôöùûüçÉÈÊËÀÂÄÎÏÔÖÙÛÜÇ', 'eeeeaaaiioouuucEEEEAAAIIOOUUUC'), '[^a-zA-Z0-9]', '', 'g')) AS c
    UNION ALL
    SELECT lower(regexp_replace(translate(coalesce(t.nom, ''), 'éèêëàâäîïôöùûüçÉÈÊËÀÂÄÎÏÔÖÙÛÜÇ', 'eeeeaaaiioouuucEEEEAAAIIOOUUUC'), '[^a-zA-Z0-9]', '', 'g'))
    FROM public.mission_techniciens t WHERE t.id = _tech
  ) x;
$$;

CREATE OR REPLACE FUNCTION public.cles_liste_intervenants(_noms text[])
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT coalesce(array_agg(DISTINCT c) FILTER (WHERE c <> ''), '{}')
  FROM (
    SELECT lower(regexp_replace(translate(n, 'éèêëàâäîïôöùûüçÉÈÊËÀÂÄÎÏÔÖÙÛÜÇ', 'eeeeaaaiioouuucEEEEAAAIIOOUUUC'), '[^a-zA-Z0-9]', '', 'g')) AS c
    FROM unnest(coalesce(_noms, '{}')) n
  ) x;
$$;

-- Sous-traitant unique dont un intervenant correspond ; rien si aucun ou plusieurs.
CREATE OR REPLACE FUNCTION public.sous_traitant_des_intervenants(_cles text[])
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN count(*) = 1 THEN (array_agg(p.id))[1] END
  FROM public.partenaires p
  WHERE p.actif AND p.type = 'sous_traitant'
    AND cardinality(_cles) > 0
    AND public.cles_liste_intervenants(p.intervenants) && _cles;
$$;

CREATE OR REPLACE FUNCTION public.rattacher_sous_traitant_intervenant()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _trouve uuid;
  _pct numeric;
BEGIN
  IF NEW.technicien IS NULL AND NEW.mission_technicien_id IS NULL
     AND (TG_OP = 'INSERT' OR (OLD.technicien IS NULL AND OLD.mission_technicien_id IS NULL)) THEN
    RETURN NEW;
  END IF;
  _trouve := public.sous_traitant_des_intervenants(public.cles_intervenant(NEW.technicien, NEW.mission_technicien_id));
  IF _trouve IS NOT NULL THEN
    NEW.sous_traitant_id := _trouve;
    -- Montant laissé vide : prestation moins la retenue de l'entreprise.
    IF NEW.montant_sous_traitant_ht IS NULL AND coalesce(NEW.montant_ht, 0) > 0 THEN
      SELECT least(90, greatest(0, coalesce(retenue_pct, 0))) INTO _pct FROM public.partenaires WHERE id = _trouve;
      NEW.montant_sous_traitant_ht := round(NEW.montant_ht - round(NEW.montant_ht * _pct / 100, 2), 2);
    END IF;
  ELSIF TG_OP = 'UPDATE'
    AND NEW.termine_at IS NULL
    AND NEW.sous_traitant_id IS NOT NULL
    AND NEW.sous_traitant_id IS NOT DISTINCT FROM OLD.sous_traitant_id
    AND (NEW.technicien IS DISTINCT FROM OLD.technicien OR NEW.mission_technicien_id IS DISTINCT FROM OLD.mission_technicien_id)
    AND public.sous_traitant_des_intervenants(public.cles_intervenant(OLD.technicien, OLD.mission_technicien_id)) IS NOT DISTINCT FROM OLD.sous_traitant_id THEN
    -- Chantier repris par quelqu'un d'autre avant la fin : le rattachement automatique tombe.
    NEW.sous_traitant_id := NULL;
    NEW.montant_sous_traitant_ht := NULL;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS rattacher_sous_traitant_intervenant ON public.rendezvous;
CREATE TRIGGER rattacher_sous_traitant_intervenant
BEFORE INSERT OR UPDATE ON public.rendezvous
FOR EACH ROW EXECUTE FUNCTION public.rattacher_sous_traitant_intervenant();

-- Liste modifiée sur la fiche : les chantiers déjà confiés à ces personnes sont rattachés.
CREATE OR REPLACE FUNCTION public.rattacher_chantiers_intervenants()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _cles text[] := public.cles_liste_intervenants(NEW.intervenants);
BEGIN
  IF NEW.actif AND NEW.type = 'sous_traitant' AND cardinality(_cles) > 0 THEN
    UPDATE public.rendezvous r SET sous_traitant_id = NEW.id
    WHERE r.sous_traitant_id IS NULL
      AND public.cles_intervenant(r.technicien, r.mission_technicien_id) && _cles;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS rattacher_chantiers_intervenants ON public.partenaires;
CREATE TRIGGER rattacher_chantiers_intervenants
AFTER INSERT OR UPDATE OF intervenants, actif ON public.partenaires
FOR EACH ROW EXECUTE FUNCTION public.rattacher_chantiers_intervenants();

REVOKE ALL ON FUNCTION public.cles_intervenant(text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sous_traitant_des_intervenants(text[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rattacher_sous_traitant_intervenant() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rattacher_chantiers_intervenants() FROM PUBLIC, anon, authenticated;

UPDATE public.partenaires
SET intervenants = ARRAY['Rayen', 'Rayan', 'Mohamed Ali', 'Mabrouk Mohamed Ali']
WHERE id = 'b760460e-62f0-4fdb-b500-7fe9f907aad0';