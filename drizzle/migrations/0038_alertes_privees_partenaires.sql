CREATE TABLE public.partenaire_notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 partenaire_id uuid NOT NULL REFERENCES public.partenaires(id) ON DELETE CASCADE,
 rendezvous_id uuid REFERENCES public.rendezvous(id) ON DELETE SET NULL,
 type text NOT NULL,
 titre text NOT NULL,
 message text NOT NULL DEFAULT '',
 rubrique text NOT NULL DEFAULT 'suivi',
 created_at timestamptz NOT NULL DEFAULT now(),
 lu_at timestamptz,
 verification uuid NOT NULL DEFAULT gen_random_uuid()
);
GRANT ALL ON public.partenaire_notifications TO service_role;
REVOKE ALL ON public.partenaire_notifications FROM anon, authenticated;
ALTER TABLE public.partenaire_notifications ENABLE ROW LEVEL SECURITY;
CREATE INDEX partenaire_notifications_date ON public.partenaire_notifications(partenaire_id,created_at DESC);
CREATE OR REPLACE FUNCTION public.alerter_partenaire(_rdv uuid,_type text,_titre text,_message text,_rubrique text DEFAULT 'suivi') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.rendezvous%ROWTYPE;
BEGIN
 SELECT * INTO r FROM public.rendezvous WHERE id=_rdv;
 IF r.partenaire_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.partenaires p WHERE p.id=r.partenaire_id AND p.actif AND p.type='donneur_ordre' AND p.owner_user_id=r.user_id) THEN RETURN; END IF;
 IF _type='photos' AND EXISTS(SELECT 1 FROM public.partenaire_notifications WHERE partenaire_id=r.partenaire_id AND rendezvous_id=_rdv AND type='photos' AND created_at>now()-interval '15 minutes') THEN RETURN; END IF;
 INSERT INTO public.partenaire_notifications(partenaire_id,rendezvous_id,type,titre,message,rubrique) VALUES(r.partenaire_id,_rdv,_type,_titre,concat(r.client_nom,' — ',_message),_rubrique);
END $$;
REVOKE ALL ON FUNCTION public.alerter_partenaire(uuid,text,text,text,text) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.notifier_evenement_chantier_partenaire() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  PERFORM public.alerter_partenaire(NEW.id,'planning','Nouveau dossier', 'Dossier ajouté au planning.','planning');
  RETURN NEW;
 END IF;
 IF NEW.partenaire_id IS DISTINCT FROM OLD.partenaire_id THEN
  PERFORM public.alerter_partenaire(NEW.id,'planning','Dossier ajouté à votre planning','Consultez les informations du chantier.','planning');
 END IF;
 IF NEW.mission_technicien_id IS DISTINCT FROM OLD.mission_technicien_id OR NEW.technicien IS DISTINCT FROM OLD.technicien THEN
  PERFORM public.alerter_partenaire(NEW.id,'affectation','Responsable du dossier mis à jour',coalesce(nullif(NEW.technicien,''),'À affecter'),'planning');
 END IF;
 IF NEW.statut IS DISTINCT FROM OLD.statut OR NEW.demarre_at IS DISTINCT FROM OLD.demarre_at OR NEW.termine_at IS DISTINCT FROM OLD.termine_at THEN
  PERFORM public.alerter_partenaire(NEW.id,'avancement','Avancement des travaux',CASE WHEN NEW.termine_at IS NOT NULL OR NEW.statut IN ('termine','realise') THEN 'Travaux terminés. Le dossier complet est téléchargeable.' WHEN NEW.statut='en_pause' THEN 'Travaux en pause.' WHEN NEW.statut='non_realise' THEN 'Intervention non réalisée : '||coalesce(NEW.echec_motif,'motif à préciser') WHEN NEW.statut='en_cours' THEN 'Travaux en cours.' ELSE 'État : '||NEW.statut END);
 END IF;
 IF NEW.probleme IS DISTINCT FROM OLD.probleme OR NEW.probleme_note IS DISTINCT FROM OLD.probleme_note THEN
  PERFORM public.alerter_partenaire(NEW.id,'probleme',CASE WHEN NEW.probleme THEN 'Problème signalé' ELSE 'Signalement mis à jour' END,coalesce(NEW.probleme_note,'Consultez le dossier pour le suivi.'));
 END IF;
 IF NEW.date_debut IS DISTINCT FROM OLD.date_debut THEN
  PERFORM public.alerter_partenaire(NEW.id,'planning','Rendez-vous reprogrammé',to_char(NEW.date_debut AT TIME ZONE 'Europe/Paris','DD-MM-YYYY HH24:MI'),'planning');
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.notifier_evenement_chantier_partenaire() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER partenaire_evenement_chantier AFTER INSERT OR UPDATE ON public.rendezvous FOR EACH ROW EXECUTE FUNCTION public.notifier_evenement_chantier_partenaire();
CREATE OR REPLACE FUNCTION public.notifier_piece_partenaire() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_TABLE_NAME='rendezvous_photos' THEN
  PERFORM public.alerter_partenaire(NEW.rendezvous_id,'photos','Photos disponibles','Les nouvelles photos sont consultables et téléchargeables.');
 ELSIF TG_TABLE_NAME='rendezvous_fiches' THEN
  PERFORM public.alerter_partenaire(NEW.rendezvous_id,'fiche','Fiche technique disponible',NEW.nom,'imports');
 ELSE
  PERFORM public.alerter_partenaire(NEW.rendezvous_id,'pv','PV / rapport disponible','Le rapport enregistré est disponible dans le dossier complet.');
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.notifier_piece_partenaire() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER partenaire_photo AFTER INSERT ON public.rendezvous_photos FOR EACH ROW EXECUTE FUNCTION public.notifier_piece_partenaire();
CREATE TRIGGER partenaire_fiche AFTER INSERT ON public.rendezvous_fiches FOR EACH ROW EXECUTE FUNCTION public.notifier_piece_partenaire();
CREATE TRIGGER partenaire_pv AFTER INSERT ON public.rapport_remplis FOR EACH ROW EXECUTE FUNCTION public.notifier_piece_partenaire();
CREATE TRIGGER partenaire_cri AFTER INSERT ON public.cri_total FOR EACH ROW EXECUTE FUNCTION public.notifier_piece_partenaire();
CREATE TRIGGER partenaire_rapport AFTER INSERT ON public.rapports FOR EACH ROW EXECUTE FUNCTION public.notifier_piece_partenaire();
CREATE OR REPLACE FUNCTION public.notifier_finances_partenaire() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.attachements_travaux%ROWTYPE; cible uuid;
BEGIN
 IF TG_TABLE_NAME='attachements_travaux' THEN
  IF NEW.sent_at IS NULL OR NEW.statut='annule' THEN RETURN NEW; END IF;
  IF NEW.sent_at IS NOT DISTINCT FROM OLD.sent_at AND NEW.statut IS NOT DISTINCT FROM OLD.statut AND NEW.facture_id IS NOT DISTINCT FROM OLD.facture_id THEN RETURN NEW; END IF;
  a:=NEW;
  FOR cible IN SELECT DISTINCT r.id FROM public.rendezvous r WHERE r.user_id=a.created_by AND (r.id=a.rendezvous_id OR EXISTS(SELECT 1 FROM public.attachement_items i WHERE i.attachement_id=a.id AND i.rendezvous_id=r.id)) LOOP
   PERFORM public.alerter_partenaire(cible,'finances','Attachement disponible / mis à jour',a.numero,'documents');
  END LOOP;
 ELSE
  IF NEW.statut IN ('brouillon','annule') THEN RETURN NEW; END IF;
  IF NEW.statut IS NOT DISTINCT FROM OLD.statut AND NEW.depose_at IS NOT DISTINCT FROM OLD.depose_at THEN RETURN NEW; END IF;
  FOR a IN SELECT * FROM public.attachements_travaux WHERE facture_id=NEW.id AND created_by=NEW.created_by AND sent_at IS NOT NULL AND statut<>'annule' LOOP
   FOR cible IN SELECT DISTINCT r.id FROM public.rendezvous r WHERE r.user_id=a.created_by AND (r.id=a.rendezvous_id OR EXISTS(SELECT 1 FROM public.attachement_items i WHERE i.attachement_id=a.id AND i.rendezvous_id=r.id)) LOOP
    PERFORM public.alerter_partenaire(cible,'finances','Facture mise à jour',NEW.numero||' — '||NEW.statut,'documents');
   END LOOP;
  END LOOP;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.notifier_finances_partenaire() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER partenaire_finances_att AFTER UPDATE ON public.attachements_travaux FOR EACH ROW EXECUTE FUNCTION public.notifier_finances_partenaire();
CREATE TRIGGER partenaire_finances_fac AFTER UPDATE ON public.factures FOR EACH ROW EXECUTE FUNCTION public.notifier_finances_partenaire();
CREATE OR REPLACE FUNCTION public.email_evenement_partenaire() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM net.http_post(url:='https://irvetechnologie.fr/api/public/notification-partenaire',headers:='{"Content-Type":"application/json"}'::jsonb,body:=jsonb_build_object('id',NEW.id,'verification',NEW.verification),timeout_milliseconds:=10000);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.email_evenement_partenaire() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER partenaire_email_evenement AFTER INSERT ON public.partenaire_notifications FOR EACH ROW EXECUTE FUNCTION public.email_evenement_partenaire();
CREATE OR REPLACE FUNCTION public.materiel_initial_partenaire() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.partenaire_id IS NOT NULL AND NEW.materiel_statut='en_cours' THEN NEW.materiel_statut:=CASE WHEN upper(trim(coalesce(NEW.reseau_client,'')))='DKV' THEN 'envoye' ELSE 'recupere_agence' END; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.materiel_initial_partenaire() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER materiel_initial_partenaire BEFORE INSERT ON public.rendezvous FOR EACH ROW EXECUTE FUNCTION public.materiel_initial_partenaire();