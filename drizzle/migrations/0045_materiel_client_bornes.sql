CREATE TABLE public.materiel_client (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partenaire_id uuid REFERENCES public.partenaires(id) ON DELETE CASCADE,
  numero_serie text NOT NULL,
  designation text,
  code_lu text,
  statut text NOT NULL DEFAULT 'en_stock' CHECK (statut IN ('en_stock','remis','pose','retour')),
  technicien_id uuid REFERENCES public.mission_techniciens(id) ON DELETE SET NULL,
  rendezvous_id uuid REFERENCES public.rendezvous(id) ON DELETE SET NULL,
  recu_at timestamptz,
  remis_at timestamptz,
  pose_at timestamptz,
  retour_at timestamptz,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX materiel_client_serie_unique ON public.materiel_client (COALESCE(partenaire_id, '00000000-0000-0000-0000-000000000000'::uuid), numero_serie);
CREATE INDEX materiel_client_partenaire_idx ON public.materiel_client (partenaire_id, statut);
CREATE INDEX materiel_client_technicien_idx ON public.materiel_client (technicien_id);
CREATE INDEX materiel_client_rendezvous_idx ON public.materiel_client (rendezvous_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.materiel_client TO authenticated;
GRANT ALL ON public.materiel_client TO service_role;
ALTER TABLE public.materiel_client ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage materiel client" ON public.materiel_client FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE TRIGGER materiel_client_updated_at BEFORE UPDATE ON public.materiel_client FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();