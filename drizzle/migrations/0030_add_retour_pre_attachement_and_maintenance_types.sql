ALTER TABLE public.rendezvous
  ADD COLUMN IF NOT EXISTS maintenance_type text,
  ADD COLUMN IF NOT EXISTS retour_articles jsonb NOT NULL DEFAULT '[]'::jsonb;

INSERT INTO public.bordereau_prestations (donneur_ordre, categorie, section, reference, libelle, unite, prix_unitaire, ordre, actif)
SELECT v.donneur_ordre, v.categorie, v.section, v.reference, v.libelle, v.unite, v.prix_unitaire, v.ordre, true
FROM (VALUES
  ('ensio', 'Bornes IRVE — B2C', '3 — Maintenance et mise en service', NULL, 'Maintenance — problème sur installation (tore de mesure, dépannage)', 'forfait', 150, 32),
  ('ensio', 'Bornes IRVE — B2C', '3 — Maintenance et mise en service', NULL, 'Maintenance — remise en état', 'forfait', 150, 33),
  ('ensio', 'Bornes IRVE — B2C', '3 — Maintenance et mise en service', NULL, 'Maintenance — remplacement de borne', 'forfait', 150, 34),
  ('ensio', 'Bornes IRVE — B2C', '2 — Travaux supplémentaires', NULL, 'TS supplémentaire (intervention / maintenance)', 'forfait', 150, 26)
) AS v(donneur_ordre, categorie, section, reference, libelle, unite, prix_unitaire, ordre)
WHERE NOT EXISTS (
  SELECT 1 FROM public.bordereau_prestations b
  WHERE b.donneur_ordre = v.donneur_ordre AND b.libelle = v.libelle
);