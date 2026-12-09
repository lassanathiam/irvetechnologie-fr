CREATE TABLE public.materiel_operateurs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partenaire_id uuid NOT NULL REFERENCES public.partenaires(id) ON DELETE CASCADE,
  nom text NOT NULL,
  prefixe text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX materiel_operateurs_nom_unique ON public.materiel_operateurs (partenaire_id, lower(nom));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.materiel_operateurs TO authenticated;
GRANT ALL ON public.materiel_operateurs TO service_role;
ALTER TABLE public.materiel_operateurs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage materiel operateurs" ON public.materiel_operateurs FOR ALL TO authenticated USING ((select public.is_staff())) WITH CHECK ((select public.is_staff()));