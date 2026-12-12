CREATE TABLE public.sous_traitant_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partenaire_id uuid NOT NULL REFERENCES public.partenaires(id) ON DELETE CASCADE,
  categorie text NOT NULL CHECK (categorie IN ('kbis','assurance','urssaf','rib','facture','autre')),
  nom text NOT NULL,
  path text NOT NULL,
  mime text NOT NULL,
  expire_le date,
  numero text,
  montant_ht numeric(12,2) CHECK (montant_ht IS NULL OR montant_ht >= 0),
  rendezvous_ids uuid[] NOT NULL DEFAULT '{}',
  paye_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sous_traitant_documents_partenaire_idx ON public.sous_traitant_documents (partenaire_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sous_traitant_documents TO authenticated;
GRANT ALL ON public.sous_traitant_documents TO service_role;
ALTER TABLE public.sous_traitant_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Equipe gere documents sous-traitants" ON public.sous_traitant_documents
  FOR ALL TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());