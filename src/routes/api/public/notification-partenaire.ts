import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';

export const Route = createFileRoute('/api/public/notification-partenaire')({
  server: { handlers: { POST: async ({ request }) => {
    if (Number(request.headers.get('content-length') ?? '0') > 1024) return new Response('Requête refusée', { status: 413 });
    const raw = await request.text();
    if (raw.length > 1024) return new Response('Requête refusée', { status: 413 });
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return new Response('Requête invalide', { status: 400 }); }
    const data = z.object({ id: z.string().uuid(), verification: z.string().uuid() }).safeParse(body);
    if (!data.success) return new Response('Requête invalide', { status: 400 });
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { envoyerAlertePartenaire } = await import('@/lib/notifications-partenaire.server');
    const { sendTemplateEmail } = await import('@/lib/email-templates/send-email');
    try {
      const ok = await envoyerAlertePartenaire(supabaseAdmin, data.data.id, data.data.verification, async (to, templateData, idempotencyKey) => {
        const result = await sendTemplateEmail('alerte-partenaire', to, { templateData, idempotencyKey });
        if (!result.sent && result.reason === 'email_not_configured') throw new Error('Email non configuré');
      });
      return new Response(ok ? 'ok' : 'Accès refusé', { status: ok ? 200 : 401, headers: { 'Cache-Control': 'no-store' } });
    } catch { console.error('Email partenaire indisponible ; notification conservée dans l’espace.'); return new Response('Envoi indisponible', { status: 503 }); }
  } } },
});