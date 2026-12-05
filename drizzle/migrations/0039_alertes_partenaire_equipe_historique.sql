CREATE OR REPLACE FUNCTION public.alerter_partenaire(_rdv uuid,_type text,_titre text,_message text,_rubrique text DEFAULT 'suivi') RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.rendezvous%ROWTYPE;
BEGIN
 SELECT * INTO r FROM public.rendezvous WHERE id=_rdv;
 IF r.partenaire_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.partenaires p WHERE p.id=r.partenaire_id AND p.actif AND p.type='donneur_ordre' AND (p.owner_user_id=r.user_id OR (p.owner_user_id IS NULL AND r.user_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.rendezvous autre WHERE autre.partenaire_id=p.id AND autre.user_id IS DISTINCT FROM r.user_id)))) THEN RETURN; END IF;
 IF _type='photos' AND EXISTS(SELECT 1 FROM public.partenaire_notifications WHERE partenaire_id=r.partenaire_id AND rendezvous_id=_rdv AND type='photos' AND created_at>now()-interval '15 minutes') THEN RETURN; END IF;
 INSERT INTO public.partenaire_notifications(partenaire_id,rendezvous_id,type,titre,message,rubrique) VALUES(r.partenaire_id,_rdv,_type,_titre,concat(r.client_nom,' — ',_message),_rubrique);
END $$;
CREATE OR REPLACE FUNCTION public.materiel_initial_partenaire() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.partenaire_id IS NOT NULL AND (TG_OP='UPDATE' OR NEW.materiel_statut='en_cours') THEN NEW.materiel_statut:=CASE WHEN upper(trim(coalesce(NEW.reseau_client,'')))='DKV' THEN 'envoye' ELSE 'recupere_agence' END; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER materiel_operateur_partenaire BEFORE UPDATE OF reseau_client ON public.rendezvous FOR EACH ROW WHEN (OLD.reseau_client IS DISTINCT FROM NEW.reseau_client) EXECUTE FUNCTION public.materiel_initial_partenaire();