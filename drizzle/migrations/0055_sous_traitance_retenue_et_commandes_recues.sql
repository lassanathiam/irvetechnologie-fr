ALTER TABLE public.partenaires
  ADD COLUMN retenue_pct numeric(7,4) NOT NULL DEFAULT 0 CHECK (retenue_pct >= 0 AND retenue_pct <= 90),
  ADD COLUMN iban text,
  ADD COLUMN bic text;
UPDATE public.partenaires SET retenue_pct = 16.6667 WHERE type = 'sous_traitant';
ALTER TABLE public.partenaire_transmissions DROP CONSTRAINT partenaire_transmissions_nature_check;
ALTER TABLE public.partenaire_transmissions ADD CONSTRAINT partenaire_transmissions_nature_check CHECK (nature = ANY (ARRAY['planning'::text, 'fiche'::text, 'commande'::text]));