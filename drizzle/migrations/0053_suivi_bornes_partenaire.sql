ALTER TABLE public.partenaires ADD COLUMN suivi_bornes boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.partenaires.suivi_bornes IS 'Scan des bornes (stock, pose, défectueuse) activé pour ce donneur d''ordre uniquement.';
UPDATE public.partenaires SET suivi_bornes = true WHERE id = '798ef287-71a8-42b9-9944-1cdd114ff586';