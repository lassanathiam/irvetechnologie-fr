CREATE OR REPLACE FUNCTION public.email_evenement_partenaire() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.type IN ('chantier_demarre','chantier_pause','chantier_non_realise','probleme') OR (NEW.type='avancement' AND NEW.message ~ '— (Travaux en pause\.|Intervention non réalisée :)') THEN
  PERFORM net.http_post(url:='https://irvetechnologie.fr/api/public/notification-partenaire',headers:='{"Content-Type":"application/json"}'::jsonb,body:=jsonb_build_object('id',NEW.id,'verification',NEW.verification),timeout_milliseconds:=10000);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.email_evenement_partenaire() FROM PUBLIC,anon,authenticated;

-- Regression: exercise the real trigger in a subtransaction. All fake events
-- and queued HTTP requests are rolled back before pg_net can dispatch them.
DO $test$
DECLARE event_id uuid; proof uuid; queued integer; scenario record;
BEGIN
 BEGIN
  CREATE TEMP TABLE test_email_demarrage_partenaire (id uuid, verification uuid, type text, message text) ON COMMIT DROP;
  CREATE TRIGGER test_email_evenement AFTER INSERT ON test_email_demarrage_partenaire FOR EACH ROW EXECUTE FUNCTION public.email_evenement_partenaire();
  FOR scenario IN SELECT * FROM (VALUES
   ('chantier_demarre','Client — Travaux démarrés à 10:00. Démarrage tardif : Rendez-vous décalé à 10 h',1),
   ('chantier_pause','Client — Travaux en pause.',1),
   ('chantier_non_realise','Client — Intervention non réalisée : absent',1),
   ('probleme','Client — Problème signalé',1),
   ('avancement','Client — Travaux en pause.',1),
   ('avancement','Client — Intervention non réalisée : absent',1),
   ('chantier_termine','Client — Travaux terminés.',0),
   ('avancement','Client — Travaux en cours.',0),
   ('avancement','Client — État : confirme',0),
   ('planning','Client — Rendez-vous reprogrammé',0)
  ) AS cases(event_type,event_message,expected) LOOP
   event_id := gen_random_uuid(); proof := gen_random_uuid();
   INSERT INTO test_email_demarrage_partenaire VALUES(event_id,proof,scenario.event_type,scenario.event_message);
   SELECT count(*) INTO queued FROM net.http_request_queue WHERE convert_from(body,'UTF8')::jsonb->>'id'=event_id::text AND convert_from(body,'UTF8')::jsonb->>'verification'=proof::text AND url='https://irvetechnologie.fr/api/public/notification-partenaire';
   IF queued <> scenario.expected THEN RAISE EXCEPTION 'Email trigger regression for %: expected %, got %',scenario.event_type,scenario.expected,queued; END IF;
  END LOOP;
  RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='Successful regression: roll back all test HTTP requests';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
 END;
END $test$;