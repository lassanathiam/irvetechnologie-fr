import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';

/** Appelée par la base à chaque nouvelle alerte de la cloche d'un technicien : fait sonner ses téléphones, une seule fois. */
export const Route = createFileRoute('/api/public/notification-technicien')({
  server: { handlers: { POST: async ({ request }) => {
    const raw = await request.text();
    if (raw.length > 1024) return new Response('Requête refusée', { status: 413 });
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return new Response('Requête invalide', { status: 400 }); }
    const data = z.object({ id: z.string().uuid(), verification: z.string().uuid() }).safeParse(body);
    if (!data.success) return new Response('Requête invalide', { status: 400 });
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { envoyerPushTechnicien } = await import('@/lib/push.server');
    const ok = await envoyerPushTechnicien(supabaseAdmin, data.data.id, data.data.verification);
    return new Response(ok ? 'ok' : 'Accès refusé', { status: ok ? 200 : 401, headers: { 'Cache-Control': 'no-store' } });
  } } },
});
