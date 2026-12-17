CREATE OR REPLACE FUNCTION public.email_evenement_partenaire() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.type IN ('chantier_pause','chantier_non_realise','probleme') OR (NEW.type='avancement' AND NEW.message ~ '— (Travaux en pause\.|Intervention non réalisée :)') THEN
  PERFORM net.http_post(url:='https://irvetechnologie.fr/api/public/notification-partenaire',headers:='{"Content-Type":"application/json"}'::jsonb,body:=jsonb_build_object('id',NEW.id,'verification',NEW.verification),timeout_milliseconds:=10000);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.email_evenement_partenaire() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.suivre_temps_chantier() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE instant timestamptz := clock_timestamp();
BEGIN
 IF TG_OP = 'INSERT' THEN
  IF NEW.demarre_at IS NOT NULL AND NEW.termine_at IS NULL AND NEW.statut = 'en_cours' THEN
   NEW.temps_travail_secondes := 0;
   NEW.travail_repris_at := NEW.demarre_at;
   NEW.temps_suivi_depuis := NEW.demarre_at;
  END IF;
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
  IF OLD.demarre_at IS NULL THEN
   NEW.travail_repris_at := NEW.demarre_at;
   NEW.temps_suivi_depuis := NEW.demarre_at;
   NEW.temps_travail_secondes := 0;
  ELSE
   NEW.travail_repris_at := instant;
   NEW.temps_suivi_depuis := coalesce(OLD.temps_suivi_depuis, instant);
  END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.suivre_temps_chantier() FROM PUBLIC, anon;