CREATE OR REPLACE FUNCTION public.identite_finance_partenaire(_partenaire uuid,_client text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.partenaires p WHERE p.id=_partenaire AND nullif(trim(_client),'') IS NOT NULL AND (lower(trim(_client))=lower(trim(p.nom)) OR lower(trim(_client))=lower(trim(p.raison_sociale)) OR EXISTS(SELECT 1 FROM public.donneurs_ordre d WHERE (lower(trim(d.nom)) IN (lower(trim(p.nom)),lower(trim(p.raison_sociale))) OR lower(trim(d.raison_sociale)) IN (lower(trim(p.nom)),lower(trim(p.raison_sociale)))) AND lower(trim(_client)) IN (lower(trim(d.nom)),lower(trim(d.raison_sociale))))));
$$;
REVOKE ALL ON FUNCTION public.identite_finance_partenaire(uuid,text) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.notifier_finances_partenaire() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.attachements_travaux%ROWTYPE; cible uuid;
BEGIN
 IF TG_TABLE_NAME='attachements_travaux' THEN
  IF NEW.sent_at IS NULL OR NEW.statut='annule' THEN RETURN NEW; END IF;
  IF NEW.sent_at IS NOT DISTINCT FROM OLD.sent_at AND NEW.statut IS NOT DISTINCT FROM OLD.statut AND NEW.facture_id IS NOT DISTINCT FROM OLD.facture_id THEN RETURN NEW; END IF;
  a:=NEW;
  FOR cible IN SELECT DISTINCT r.id FROM public.rendezvous r WHERE r.user_id=a.created_by AND public.identite_finance_partenaire(r.partenaire_id,a.client_nom) AND (r.id=a.rendezvous_id OR EXISTS(SELECT 1 FROM public.attachement_items i WHERE i.attachement_id=a.id AND i.rendezvous_id=r.id)) LOOP
   PERFORM public.alerter_partenaire(cible,'finances','Attachement disponible / mis à jour',a.numero,'documents');
  END LOOP;
 ELSE
  IF NEW.statut IN ('brouillon','annule') THEN RETURN NEW; END IF;
  IF NEW.statut IS NOT DISTINCT FROM OLD.statut AND NEW.depose_at IS NOT DISTINCT FROM OLD.depose_at THEN RETURN NEW; END IF;
  FOR a IN SELECT * FROM public.attachements_travaux WHERE facture_id=NEW.id AND created_by=NEW.created_by AND sent_at IS NOT NULL AND statut<>'annule' LOOP
   FOR cible IN SELECT DISTINCT r.id FROM public.rendezvous r WHERE r.user_id=a.created_by AND public.identite_finance_partenaire(r.partenaire_id,a.client_nom) AND public.identite_finance_partenaire(r.partenaire_id,NEW.client_nom) AND (r.id=a.rendezvous_id OR EXISTS(SELECT 1 FROM public.attachement_items i WHERE i.attachement_id=a.id AND i.rendezvous_id=r.id)) LOOP
    PERFORM public.alerter_partenaire(cible,'finances','Facture mise à jour',NEW.numero||' — '||NEW.statut,'documents');
   END LOOP;
  END LOOP;
 END IF;
 RETURN NEW;
END $$;