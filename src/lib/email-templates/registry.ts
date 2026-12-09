import type { ComponentType } from 'react'
import { template as devisClientTemplate } from './devis-client'
import { template as devisSigneTemplate } from './devis-signe'
import { template as chantierTermineTemplate } from './chantier-termine'
import { template as chantierArchiveTemplate } from './chantier-archive'
import { template as rdvConfirmeTemplate } from './rdv-confirme'
import { template as rdvPropositionTemplate } from './rdv-proposition'
import { template as attachementTravauxTemplate } from './attachement-travaux'
import { template as attachementsSemaineTemplate } from './attachements-semaine'
import { template as rapportDonneurTemplate } from './rapport-donneur'
import { template as documentASignerTemplate } from './document-a-signer'
import { template as rappelRdvTemplate } from './rappel-rdv'
import { template as ensioDocumentInfoTemplate } from './ensio-document-info'
import { template as rapportEcartTemplate } from './rapport-ecart-commande'
import { template as chantierEchecTemplate } from './chantier-echec'
import { template as bilanReceptionTemplate } from './bilan-reception'
import { template as rappelClientTemplate } from './rappel-client'
import { template as alertePartenaireTemplate } from './alerte-partenaire'
import { template as guidePartenaireTemplate } from './guide-partenaire'



export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
}

/**
 * Template registry — maps template names to their React Email components.
 * Import and register new templates here after creating them in this directory.
 *
 * Example:
 *   import { template as welcomeTemplate } from './welcome'
 *   // then add to TEMPLATES: 'welcome': welcomeTemplate
 */
export const TEMPLATES: Record<string, TemplateEntry> = {
  'alerte-partenaire': alertePartenaireTemplate,
  'guide-partenaire': guidePartenaireTemplate,
  'rapport-ecart-commande': rapportEcartTemplate,
  'bilan-reception': bilanReceptionTemplate,
  'rappel-client': rappelClientTemplate,
  'devis-client': devisClientTemplate,
  'devis-signe': devisSigneTemplate,
  'chantier-termine': chantierTermineTemplate,
  'chantier-echec': chantierEchecTemplate,
  'chantier-archive': chantierArchiveTemplate,
  'rdv-confirme': rdvConfirmeTemplate,
  'rdv-proposition': rdvPropositionTemplate,
  'attachement-travaux': attachementTravauxTemplate,
  'attachements-semaine': attachementsSemaineTemplate,
  'rapport-donneur': rapportDonneurTemplate,
  'document-a-signer': documentASignerTemplate,
  'ensio-document-info': ensioDocumentInfoTemplate,
  'rappel-rdv': rappelRdvTemplate,
}


