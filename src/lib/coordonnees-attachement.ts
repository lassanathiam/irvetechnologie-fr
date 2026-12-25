type Donneur = {
  nom: string;
  raison_sociale?: string | null;
  charge_affaires_nom?: string | null;
  charge_affaires_email?: string | null;
  charge_affaires_telephone?: string | null;
};
type Contact = { nom?: string | null; raison_sociale?: string | null; contact_nom?: string | null; email?: string | null; telephone?: string | null };

const cle = (v?: string | null) => (v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Fiche partenaire portant exactement le même nom que le donneur d'ordre (jamais une ressemblance). */
export function contactDuDonneur<C extends Contact>(donneur: Donneur, contacts: C[]): C | null {
  const noms = [cle(donneur.nom), cle(donneur.raison_sociale)].filter(Boolean);
  return contacts.find((c) => [cle(c.nom), cle(c.raison_sociale)].some((n) => n && noms.includes(n))) ?? null;
}

/** Adresse de facturation du donneur conservée ; contact opérationnel issu de sa fiche partenaire. */
export function coordonneesAttachement<T extends Donneur>(donneur: T, contact?: Contact | null): T & Donneur {
  const ensio = /\bensio\b/i.test(donneur.nom);
  if (!ensio && !contact) return donneur;
  return {
    ...donneur,
    ...(ensio ? { raison_sociale: donneur.raison_sociale?.replace(/\s*\(anciennement[^)]*\)/i, "").trim() || donneur.nom } : {}),
    charge_affaires_nom: donneur.charge_affaires_nom || contact?.contact_nom || null,
    charge_affaires_email: donneur.charge_affaires_email || contact?.email || null,
    charge_affaires_telephone: donneur.charge_affaires_telephone || contact?.telephone || null,
  };
}