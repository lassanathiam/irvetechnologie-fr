ALTER TABLE public.partenaire_transmissions
  ADD COLUMN lecture_statut text CHECK (lecture_statut IN ('en_cours','faite','echec')),
  ADD COLUMN lecture_at timestamptz,
  ADD COLUMN lecture_resultat jsonb;