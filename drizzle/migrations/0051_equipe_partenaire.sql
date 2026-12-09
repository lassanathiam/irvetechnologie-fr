ALTER TABLE public.mission_techniciens ADD COLUMN partenaire_id uuid REFERENCES public.partenaires(id) ON DELETE CASCADE;
CREATE INDEX mission_techniciens_partenaire_idx ON public.mission_techniciens(partenaire_id) WHERE partenaire_id IS NOT NULL;
ALTER TABLE public.rendezvous ADD COLUMN interne_partenaire boolean NOT NULL DEFAULT false;
CREATE INDEX rendezvous_interne_partenaire_idx ON public.rendezvous(partenaire_id) WHERE interne_partenaire;