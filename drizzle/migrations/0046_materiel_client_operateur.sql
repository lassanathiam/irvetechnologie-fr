ALTER TABLE public.materiel_client ADD COLUMN operateur text;
CREATE INDEX materiel_client_operateur_idx ON public.materiel_client (partenaire_id, operateur);