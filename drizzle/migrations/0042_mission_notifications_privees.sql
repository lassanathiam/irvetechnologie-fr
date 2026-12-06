CREATE TABLE public.mission_notifications (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), technicien_id uuid NOT NULL REFERENCES public.mission_techniciens(id) ON DELETE CASCADE, rendezvous_id uuid NOT NULL REFERENCES public.rendezvous(id) ON DELETE CASCADE, type text NOT NULL, titre text NOT NULL, message text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), lu_at timestamptz);
GRANT SELECT ON public.mission_notifications TO authenticated;
GRANT ALL ON public.mission_notifications TO service_role;
ALTER TABLE public.mission_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff reads technician history" ON public.mission_notifications FOR SELECT TO authenticated USING (public.is_staff());
CREATE INDEX mission_notifications_technicien_date ON public.mission_notifications(technicien_id,created_at DESC);
CREATE INDEX mission_notifications_rendezvous ON public.mission_notifications(rendezvous_id);
CREATE OR REPLACE FUNCTION public.notifier_mission_technicien() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE evenement text; libelle text;
BEGIN
 IF NEW.mission_technicien_id IS NULL OR NEW.archive THEN RETURN NEW; END IF;
 IF TG_OP='INSERT' THEN evenement:='affectation'; libelle:='Nouveau chantier affecté';
 ELSIF NEW.mission_technicien_id IS DISTINCT FROM OLD.mission_technicien_id THEN evenement:='affectation'; libelle:='Nouveau chantier affecté';
 ELSIF NEW.statut IS DISTINCT FROM OLD.statut OR NEW.termine_at IS DISTINCT FROM OLD.termine_at OR NEW.demarre_at IS DISTINCT FROM OLD.demarre_at THEN
  IF OLD.demarre_at IS NOT NULL AND NEW.demarre_at IS NULL AND NEW.statut='confirme' AND NEW.termine_at IS NULL THEN evenement:='correction'; libelle:='Démarrage annulé';
  ELSIF NEW.termine_at IS NOT NULL OR NEW.statut IN ('termine','realise') THEN evenement:='termine'; libelle:='Chantier terminé';
  ELSIF NEW.statut='en_pause' THEN evenement:='pause'; libelle:='Travaux en pause';
  ELSIF NEW.statut='en_cours' THEN evenement:='demarrage'; libelle:=CASE WHEN OLD.demarre_at IS NOT NULL THEN 'Travaux repris' ELSE 'Arrivée et démarrage enregistrés' END;
  ELSIF NEW.statut='annule' THEN evenement:='annule'; libelle:='Chantier annulé';
  ELSE evenement:='etat'; libelle:='État du chantier mis à jour'; END IF;
 END IF;
 IF evenement IS NOT NULL THEN
  INSERT INTO public.mission_notifications(technicien_id,rendezvous_id,type,titre,message) VALUES(NEW.mission_technicien_id,NEW.id,evenement,libelle,coalesce(NEW.client_nom,'Chantier')||' · '||coalesce(NEW.cp_ville,'')||' · '||to_char(NEW.date_debut AT TIME ZONE 'Europe/Paris','DD-MM-YYYY HH24:MI'));
 END IF;
 IF TG_OP='UPDATE' THEN
  IF NEW.date_debut IS DISTINCT FROM OLD.date_debut THEN
   INSERT INTO public.mission_notifications(technicien_id,rendezvous_id,type,titre,message) VALUES(NEW.mission_technicien_id,NEW.id,'planning','Rendez-vous reprogrammé',coalesce(NEW.client_nom,'Chantier')||' · '||to_char(NEW.date_debut AT TIME ZONE 'Europe/Paris','DD-MM-YYYY HH24:MI'));
  END IF;
  IF NEW.probleme IS DISTINCT FROM OLD.probleme OR (NEW.probleme AND NEW.probleme_note IS DISTINCT FROM OLD.probleme_note) THEN
   INSERT INTO public.mission_notifications(technicien_id,rendezvous_id,type,titre,message) VALUES(NEW.mission_technicien_id,NEW.id,'probleme',CASE WHEN NEW.probleme THEN 'Problème signalé' ELSE 'Problème levé' END,coalesce(NEW.client_nom,'Chantier')||' · '||coalesce(NEW.probleme_note,'Consultez le dossier'));
  END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.notifier_mission_technicien() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER mission_evenement_chantier AFTER INSERT OR UPDATE ON public.rendezvous FOR EACH ROW EXECUTE FUNCTION public.notifier_mission_technicien();
INSERT INTO public.mission_notifications(technicien_id,rendezvous_id,type,titre,message,lu_at) SELECT r.mission_technicien_id,r.id,'etat_initial','État actuel du dossier',coalesce(r.client_nom,'Chantier')||' · '||coalesce(r.cp_ville,'')||' · État : '||r.statut,now() FROM public.rendezvous r JOIN public.mission_techniciens t ON t.id=r.mission_technicien_id WHERE t.actif AND NOT r.archive AND r.statut<>'annule';