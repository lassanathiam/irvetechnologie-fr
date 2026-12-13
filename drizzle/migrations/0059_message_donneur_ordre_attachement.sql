ALTER TABLE public.attachements_travaux ADD COLUMN IF NOT EXISTS message_client text;
ALTER TABLE public.attachements_travaux ADD CONSTRAINT attachements_message_client_longueur CHECK (message_client IS NULL OR char_length(message_client) <= 1500);
ALTER TABLE public.attachement_propositions ADD COLUMN IF NOT EXISTS nature text NOT NULL DEFAULT 'valorisation';
ALTER TABLE public.attachement_propositions ADD CONSTRAINT attachement_propositions_nature CHECK (nature IN ('valorisation', 'supplement'));