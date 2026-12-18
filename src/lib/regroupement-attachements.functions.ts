import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const regrouperAttachements = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ ids: z.array(z.string().uuid()).min(2).max(50), base: z.string().uuid(), commande: z.string().trim().min(1).max(120), montant: z.number().finite().nonnegative(), confirmer: z.literal(true) }).parse(data))
  .handler(async ({ data, context }) => {
    const r = await context.supabase.rpc("regrouper_attachements_commande", { p_ids: data.ids, p_base: data.base, p_commande: data.commande, p_montant: data.montant });
    if (r.error) throw new Error(r.error.message);
    if (!r.data) throw new Error("Regroupement impossible.");
    return { id: r.data as string };
  });