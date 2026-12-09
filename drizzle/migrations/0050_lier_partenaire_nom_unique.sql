CREATE OR REPLACE FUNCTION public.lier_partenaire_chantier()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _cle text := lower(regexp_replace(coalesce(NEW.partenaire, ''), '[^a-zA-Z0-9]', '', 'g'));
  _trouve uuid;
  _nom text;
  _nb int;
  _texte_change boolean := TG_OP = 'UPDATE' AND NEW.partenaire IS DISTINCT FROM OLD.partenaire;
BEGIN
  IF _cle = '' THEN RETURN NEW; END IF;
  -- Lien choisi explicitement : on ne le touche pas.
  IF NEW.partenaire_id IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.partenaire_id IS DISTINCT FROM OLD.partenaire_id OR NOT _texte_change) THEN
    RETURN NEW;
  END IF;
  SELECT count(*), (array_agg(p.id))[1], (array_agg(p.nom))[1] INTO _nb, _trouve, _nom
  FROM public.partenaires p
  WHERE p.actif AND p.type = 'donneur_ordre'
    AND _cle IN (lower(regexp_replace(coalesce(p.nom, ''), '[^a-zA-Z0-9]', '', 'g')),
                 lower(regexp_replace(coalesce(p.raison_sociale, ''), '[^a-zA-Z0-9]', '', 'g')));
  IF _nb = 1 THEN
    NEW.partenaire_id := _trouve;
    -- Une seule écriture par donneur d'ordre : celle de sa fiche.
    NEW.partenaire := _nom;
  ELSIF _texte_change AND _nb = 0 THEN
    NEW.partenaire_id := NULL;
  END IF;
  RETURN NEW;
END $$;