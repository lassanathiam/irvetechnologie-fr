CREATE TABLE public.mission_push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  technicien_id uuid NOT NULL REFERENCES public.mission_techniciens(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  appareil text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.mission_push_subscriptions TO authenticated;
GRANT ALL ON public.mission_push_subscriptions TO service_role;
ALTER TABLE public.mission_push_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff reads technician phones" ON public.mission_push_subscriptions FOR SELECT TO authenticated USING (public.is_staff());
CREATE INDEX mission_push_subscriptions_technicien ON public.mission_push_subscriptions(technicien_id);

ALTER TABLE public.mission_notifications ADD COLUMN IF NOT EXISTS push_verification uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE public.mission_notifications ADD COLUMN IF NOT EXISTS push_at timestamptz;

CREATE OR REPLACE FUNCTION public.pousser_notification_technicien() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.lu_at IS NULL AND NEW.type IN ('affectation','planning','annule')
    AND EXISTS(SELECT 1 FROM public.mission_push_subscriptions s WHERE s.technicien_id=NEW.technicien_id) THEN
  BEGIN
   PERFORM net.http_post(url:='https://irvetechnologie.fr/api/public/notification-technicien',headers:='{"Content-Type":"application/json"}'::jsonb,body:=jsonb_build_object('id',NEW.id,'verification',NEW.push_verification),timeout_milliseconds:=10000);
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.pousser_notification_technicien() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER mission_notification_push AFTER INSERT ON public.mission_notifications FOR EACH ROW EXECUTE FUNCTION public.pousser_notification_technicien();