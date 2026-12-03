ALTER TABLE public.rendezvous ADD COLUMN IF NOT EXISTS temps_travail_secondes double precision, ADD COLUMN IF NOT EXISTS travail_repris_at timestamptz, ADD COLUMN IF NOT EXISTS temps_suivi_depuis timestamptz;
UPDATE public.rendezvous SET temps_suivi_depuis = now(), travail_repris_at = CASE WHEN statut = 'en_cours' AND termine_at IS NULL AND demarre_at >= date_trunc('day', now()) THEN now() ELSE NULL END WHERE demarre_at IS NOT NULL;
CREATE OR REPLACE FUNCTION public.suivre_temps_chantier() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE instant timestamptz := clock_timestamp();
BEGIN
 IF TG_OP = 'INSERT' THEN
  IF NEW.demarre_at IS NOT NULL AND NEW.termine_at IS NULL AND NEW.statut = 'en_cours' THEN NEW.temps_travail_secondes := 0; NEW.travail_repris_at := instant; NEW.temps_suivi_depuis := instant; END IF;
  RETURN NEW;
 END IF;
 NEW.temps_travail_secondes := OLD.temps_travail_secondes;
 NEW.travail_repris_at := OLD.travail_repris_at;
 NEW.temps_suivi_depuis := OLD.temps_suivi_depuis;
 IF NEW.demarre_at IS NULL THEN
  NEW.travail_repris_at := NULL;
  IF OLD.demarre_at IS NOT NULL THEN NEW.temps_travail_secondes := 0; NEW.temps_suivi_depuis := instant; END IF;
 ELSIF NEW.termine_at IS NOT NULL OR NEW.statut <> 'en_cours' THEN
  IF OLD.travail_repris_at IS NOT NULL THEN NEW.temps_travail_secondes := coalesce(OLD.temps_travail_secondes, 0) + greatest(0, extract(epoch FROM (least(instant, coalesce(NEW.termine_at, instant)) - OLD.travail_repris_at))); END IF;
  NEW.travail_repris_at := NULL;
 ELSIF OLD.travail_repris_at IS NULL THEN
  NEW.travail_repris_at := instant;
  NEW.temps_suivi_depuis := coalesce(OLD.temps_suivi_depuis, instant);
  IF OLD.demarre_at IS NULL THEN NEW.temps_travail_secondes := 0; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.suivre_temps_chantier() FROM PUBLIC, anon;
CREATE TRIGGER suivre_temps_chantier BEFORE INSERT OR UPDATE ON public.rendezvous FOR EACH ROW EXECUTE FUNCTION public.suivre_temps_chantier();