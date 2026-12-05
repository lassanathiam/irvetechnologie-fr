export type ContactTechnicien = { id: string; nom: string; telephone: string | null; actif: boolean };
export function responsablePartenaire(dossier: { mission_technicien_id?: string | null; technicien?: string | null }, contacts: ContactTechnicien[]) {
  const nom = dossier.technicien?.trim() || null;
  // L'identifiant d'accès prime toujours sur un ancien nom du Planning.
  const candidats = dossier.mission_technicien_id
    ? contacts.filter(t => t.id === dossier.mission_technicien_id)
    : contacts.filter(t => t.actif && t.nom.trim().toLocaleLowerCase('fr') === nom?.toLocaleLowerCase('fr'));
  const contact = candidats.length === 1 ? candidats[0] : null;
  return { technicien: contact?.nom ?? nom, technicien_telephone: contact?.actif ? contact.telephone?.trim() || null : null };
}
export function lienAppelTechnicien(telephone?: string | null): string | null {
  if (!telephone || !/^[+\d\s().-]+$/.test(telephone)) return null;
  const numero = telephone.replace(/[\s().-]/g, '');
  return /^\+?\d{8,15}$/.test(numero) ? `tel:${numero}` : null;
}
