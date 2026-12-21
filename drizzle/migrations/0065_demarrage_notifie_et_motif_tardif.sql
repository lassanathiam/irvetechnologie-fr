ALTER TABLE public.rendezvous ADD COLUMN IF NOT EXISTS demarrage_tardif_motif text;
ALTER TABLE public.partenaires ADD COLUMN IF NOT EXISTS email_demarrage boolean NOT NULL DEFAULT false;
UPDATE public.partenaires SET email_demarrage = true WHERE id = '798ef287-71a8-42b9-9944-1cdd114ff586';

CREATE OR REPLACE FUNCTION public.notifier_evenement_chantier_partenaire()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF TG_OP='INSERT' THEN
  PERFORM public.alerter_partenaire(NEW.id,'planning','Nouveau dossier','Dossier ajouté au planning.','planning');
  RETURN NEW;
 END IF;
 IF NEW.partenaire_id IS DISTINCT FROM OLD.partenaire_id THEN
  PERFORM public.alerter_partenaire(NEW.id,'planning','Dossier ajouté à votre planning','Consultez les informations du chantier.','planning');
 END IF;
 IF NEW.mission_technicien_id IS DISTINCT FROM OLD.mission_technicien_id OR NEW.technicien IS DISTINCT FROM OLD.technicien THEN
  PERFORM public.alerter_partenaire(NEW.id,'affectation','Responsable du dossier mis à jour',coalesce(nullif(NEW.technicien,''),'À affecter'),'planning');
 END IF;
 IF NEW.statut IS DISTINCT FROM OLD.statut OR NEW.demarre_at IS DISTINCT FROM OLD.demarre_at OR NEW.termine_at IS DISTINCT FROM OLD.termine_at THEN
  IF OLD.demarre_at IS NOT NULL AND NEW.demarre_at IS NULL AND NEW.statut='confirme' AND NEW.termine_at IS NULL THEN
   NULL; -- Correction du premier démarrage : aucun événement d’avancement.
  ELSIF NEW.termine_at IS NOT NULL OR NEW.statut IN ('termine','realise') THEN
   PERFORM public.alerter_partenaire(NEW.id,'chantier_termine','Avancement des travaux','Travaux terminés. Le dossier complet est téléchargeable.');
  ELSIF NEW.statut='en_pause' THEN
   PERFORM public.alerter_partenaire(NEW.id,'chantier_pause','Avancement des travaux','Travaux en pause.');
  ELSIF NEW.statut='non_realise' THEN
   PERFORM public.alerter_partenaire(NEW.id,'chantier_non_realise','Avancement des travaux','Intervention non réalisée : '||coalesce(NEW.echec_motif,'motif à préciser'));
  ELSIF NEW.statut='en_cours' AND OLD.demarre_at IS NULL AND NEW.demarre_at IS NOT NULL THEN
   -- Premier démarrage : heure réelle d'arrivée et motif de retard éventuel.
   PERFORM public.alerter_partenaire(NEW.id,'chantier_demarre','Chantier démarré',
    'Travaux démarrés à '||to_char(NEW.demarre_at AT TIME ZONE 'Europe/Paris','HH24:MI')||' le '||to_char(NEW.demarre_at AT TIME ZONE 'Europe/Paris','DD-MM-YYYY')||'.'
    ||CASE WHEN nullif(btrim(NEW.demarrage_tardif_motif),'') IS NOT NULL THEN ' Démarrage tardif : '||btrim(NEW.demarrage_tardif_motif) ELSE '' END);
  ELSE
   PERFORM public.alerter_partenaire(NEW.id,'avancement','Avancement des travaux',CASE WHEN NEW.statut='en_cours' THEN 'Travaux en cours.' ELSE 'État : '||NEW.statut END);
  END IF;
 END IF;
 IF NEW.probleme IS DISTINCT FROM OLD.probleme OR NEW.probleme_note IS DISTINCT FROM OLD.probleme_note THEN
  PERFORM public.alerter_partenaire(NEW.id,CASE WHEN NEW.probleme THEN 'probleme' ELSE 'signalement' END,CASE WHEN NEW.probleme THEN 'Problème signalé' ELSE 'Signalement mis à jour' END,coalesce(NEW.probleme_note,'Consultez le dossier pour le suivi.'));
 END IF;
 IF NEW.date_debut IS DISTINCT FROM OLD.date_debut THEN
  PERFORM public.alerter_partenaire(NEW.id,'planning','Rendez-vous reprogrammé',to_char(NEW.date_debut AT TIME ZONE 'Europe/Paris','DD-MM-YYYY HH24:MI'),'planning');
 END IF;
 RETURN NEW;
END $function$;