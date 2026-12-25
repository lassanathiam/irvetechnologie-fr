export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          cle: string
          created_at: string
          id: string
          updated_at: string
          valeur: string | null
        }
        ComputedFields: never
        Insert: {
          cle: string
          created_at?: string
          id?: string
          updated_at?: string
          valeur?: string | null
        }
        Update: {
          cle?: string
          created_at?: string
          id?: string
          updated_at?: string
          valeur?: string | null
        }
        Relationships: []
      }
      attachement_items: {
        Row: {
          attachement_id: string
          created_at: string
          description: string | null
          id: string
          libelle: string
          ordre: number
          prix_unitaire: number
          quantite: number
          rendezvous_id: string | null
          tes: boolean
        }
        ComputedFields: never
        Insert: {
          attachement_id: string
          created_at?: string
          description?: string | null
          id?: string
          libelle: string
          ordre?: number
          prix_unitaire?: number
          quantite?: number
          rendezvous_id?: string | null
          tes?: boolean
        }
        Update: {
          attachement_id?: string
          created_at?: string
          description?: string | null
          id?: string
          libelle?: string
          ordre?: number
          prix_unitaire?: number
          quantite?: number
          rendezvous_id?: string | null
          tes?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "attachement_items_attachement_id_fkey"
            columns: ["attachement_id"]
            isOneToOne: false
            referencedRelation: "attachements_travaux"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachement_items_rendezvous_id_fkey"
            columns: ["rendezvous_id"]
            isOneToOne: false
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
        ]
      }
      attachement_propositions: {
        Row: {
          attachement_id: string
          commentaire: string | null
          created_at: string
          id: string
          lignes: NonNullable<Json>
          nature: string
          signataire_nom: string
          statut: string
          total_ht: number
          traite_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attachement_id: string
          commentaire?: string | null
          created_at?: string
          id?: string
          lignes?: NonNullable<Json>
          nature?: string
          signataire_nom: string
          statut?: string
          total_ht?: number
          traite_at?: string | null
          updated_at?: string
        }
        Update: {
          attachement_id?: string
          commentaire?: string | null
          created_at?: string
          id?: string
          lignes?: NonNullable<Json>
          nature?: string
          signataire_nom?: string
          statut?: string
          total_ht?: number
          traite_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attachement_propositions_attachement_id_fkey"
            columns: ["attachement_id"]
            isOneToOne: false
            referencedRelation: "attachements_travaux"
            referencedColumns: ["id"]
          },
        ]
      }
      attachements_travaux: {
        Row: {
          accepted_at: string | null
          activite: string
          attachement_initial_id: string | null
          attachement_initial_numero: string | null
          autoliquidation: boolean
          bon_commande: string | null
          client_adresse: string | null
          client_cp_ville: string | null
          client_email: string | null
          client_nom: string
          client_telephone: string | null
          correction_demandee_at: string | null
          created_at: string
          created_by: string | null
          date_echeance: string
          date_emission: string
          demande_correction: string | null
          depose_at: string | null
          envoye_facturation_at: string | null
          facture_id: string | null
          id: string
          last_viewed_at: string | null
          message_client: string | null
          nb_rappels: number
          notes: string | null
          numero: string
          numero_affaire: string | null
          numero_ticket: string
          objet: string | null
          paye_at: string | null
          proposition_autorisee: boolean
          public_token: string
          rappel_at: string | null
          refused_at: string | null
          rendezvous_id: string | null
          sent_at: string | null
          signataire_nom: string | null
          statut: string
          total_ht: number
          total_ttc: number
          total_tva: number
          updated_at: string
          validation_requise: boolean
          view_count: number
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          activite?: string
          attachement_initial_id?: string | null
          attachement_initial_numero?: string | null
          autoliquidation?: boolean
          bon_commande?: string | null
          client_adresse?: string | null
          client_cp_ville?: string | null
          client_email?: string | null
          client_nom: string
          client_telephone?: string | null
          correction_demandee_at?: string | null
          created_at?: string
          created_by?: string | null
          date_echeance?: string
          date_emission?: string
          demande_correction?: string | null
          depose_at?: string | null
          envoye_facturation_at?: string | null
          facture_id?: string | null
          id?: string
          last_viewed_at?: string | null
          message_client?: string | null
          nb_rappels?: number
          notes?: string | null
          numero: string
          numero_affaire?: string | null
          numero_ticket: string
          objet?: string | null
          paye_at?: string | null
          proposition_autorisee?: boolean
          public_token?: string
          rappel_at?: string | null
          refused_at?: string | null
          rendezvous_id?: string | null
          sent_at?: string | null
          signataire_nom?: string | null
          statut?: string
          total_ht?: number
          total_ttc?: number
          total_tva?: number
          updated_at?: string
          validation_requise?: boolean
          view_count?: number
          viewed_at?: string | null
        }
        Update: {
          accepted_at?: string | null
          activite?: string
          attachement_initial_id?: string | null
          attachement_initial_numero?: string | null
          autoliquidation?: boolean
          bon_commande?: string | null
          client_adresse?: string | null
          client_cp_ville?: string | null
          client_email?: string | null
          client_nom?: string
          client_telephone?: string | null
          correction_demandee_at?: string | null
          created_at?: string
          created_by?: string | null
          date_echeance?: string
          date_emission?: string
          demande_correction?: string | null
          depose_at?: string | null
          envoye_facturation_at?: string | null
          facture_id?: string | null
          id?: string
          last_viewed_at?: string | null
          message_client?: string | null
          nb_rappels?: number
          notes?: string | null
          numero?: string
          numero_affaire?: string | null
          numero_ticket?: string
          objet?: string | null
          paye_at?: string | null
          proposition_autorisee?: boolean
          public_token?: string
          rappel_at?: string | null
          refused_at?: string | null
          rendezvous_id?: string | null
          sent_at?: string | null
          signataire_nom?: string | null
          statut?: string
          total_ht?: number
          total_ttc?: number
          total_tva?: number
          updated_at?: string
          validation_requise?: boolean
          view_count?: number
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attachements_travaux_attachement_initial_id_fkey"
            columns: ["attachement_initial_id"]
            isOneToOne: false
            referencedRelation: "attachements_travaux"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachements_travaux_facture_id_fkey"
            columns: ["facture_id"]
            isOneToOne: false
            referencedRelation: "factures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attachements_travaux_rendezvous_id_fkey"
            columns: ["rendezvous_id"]
            isOneToOne: false
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_articles: {
        Row: {
          content_html: string
          created_at: string
          featured_image_alt: string | null
          featured_image_url: string | null
          id: string
          language: string
          meta_description: string
          published_at: string
          revision: number
          slug: string
          sorank_article_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content_html?: string
          created_at?: string
          featured_image_alt?: string | null
          featured_image_url?: string | null
          id?: string
          language?: string
          meta_description?: string
          published_at: string
          revision?: number
          slug: string
          sorank_article_id: string
          title: string
          updated_at: string
        }
        Update: {
          content_html?: string
          created_at?: string
          featured_image_alt?: string | null
          featured_image_url?: string | null
          id?: string
          language?: string
          meta_description?: string
          published_at?: string
          revision?: number
          slug?: string
          sorank_article_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      bordereau_prestations: {
        Row: {
          actif: boolean
          categorie: string
          created_at: string
          donneur_ordre: string
          id: string
          libelle: string
          ordre: number
          prix_unitaire: number
          reference: string | null
          section: string | null
          unite: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actif?: boolean
          categorie: string
          created_at?: string
          donneur_ordre?: string
          id?: string
          libelle: string
          ordre?: number
          prix_unitaire?: number
          reference?: string | null
          section?: string | null
          unite?: string
          updated_at?: string
        }
        Update: {
          actif?: boolean
          categorie?: string
          created_at?: string
          donneur_ordre?: string
          id?: string
          libelle?: string
          ordre?: number
          prix_unitaire?: number
          reference?: string | null
          section?: string | null
          unite?: string
          updated_at?: string
        }
        Relationships: []
      }
      bornes: {
        Row: {
          actif: boolean
          atout: string
          badge: string | null
          created_at: string
          id: string
          nom: string
          ordre: number
          phase: string
          photo_path: string | null
          prix_ttc: number | null
          puissance: string
          slug: string
          updated_at: string
          usage: string
          vedette: boolean
        }
        ComputedFields: never
        Insert: {
          actif?: boolean
          atout?: string
          badge?: string | null
          created_at?: string
          id?: string
          nom: string
          ordre?: number
          phase?: string
          photo_path?: string | null
          prix_ttc?: number | null
          puissance?: string
          slug: string
          updated_at?: string
          usage?: string
          vedette?: boolean
        }
        Update: {
          actif?: boolean
          atout?: string
          badge?: string | null
          created_at?: string
          id?: string
          nom?: string
          ordre?: number
          phase?: string
          photo_path?: string | null
          prix_ttc?: number | null
          puissance?: string
          slug?: string
          updated_at?: string
          usage?: string
          vedette?: boolean
        }
        Relationships: []
      }
      catalogue_forfaits: {
        Row: {
          created_at: string
          id: string
          palier_m: number
          prix_ttc: number
          produit_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          palier_m: number
          prix_ttc: number
          produit_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          palier_m?: number
          prix_ttc?: number
          produit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalogue_forfaits_produit_id_fkey"
            columns: ["produit_id"]
            isOneToOne: false
            referencedRelation: "catalogue_produits"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogue_options: {
        Row: {
          actif: boolean
          code: string
          created_at: string
          description: string | null
          id: string
          libelle: string
          ordre: number
          prix_ttc: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actif?: boolean
          code: string
          created_at?: string
          description?: string | null
          id?: string
          libelle: string
          ordre?: number
          prix_ttc?: number | null
          updated_at?: string
        }
        Update: {
          actif?: boolean
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          libelle?: string
          ordre?: number
          prix_ttc?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      catalogue_options_couts: {
        Row: {
          cout_ht: number | null
          option_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cout_ht?: number | null
          option_id: string
          updated_at?: string
        }
        Update: {
          cout_ht?: number | null
          option_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalogue_options_couts_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: true
            referencedRelation: "catalogue_options"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogue_prix_achat: {
        Row: {
          actualise_le: string | null
          disponibilite: string | null
          fournisseur: string | null
          frais_livraison_ht: number
          justificatif_path: string | null
          prix_achat_ht: number | null
          produit_id: string
          reference_fournisseur: string | null
          remise_pct: number
          tva_achat_pct: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actualise_le?: string | null
          disponibilite?: string | null
          fournisseur?: string | null
          frais_livraison_ht?: number
          justificatif_path?: string | null
          prix_achat_ht?: number | null
          produit_id: string
          reference_fournisseur?: string | null
          remise_pct?: number
          tva_achat_pct?: number
          updated_at?: string
        }
        Update: {
          actualise_le?: string | null
          disponibilite?: string | null
          fournisseur?: string | null
          frais_livraison_ht?: number
          justificatif_path?: string | null
          prix_achat_ht?: number | null
          produit_id?: string
          reference_fournisseur?: string | null
          remise_pct?: number
          tva_achat_pct?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalogue_prix_achat_produit_id_fkey"
            columns: ["produit_id"]
            isOneToOne: true
            referencedRelation: "catalogue_produits"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogue_produits: {
        Row: {
          actif: boolean
          autres_fonctions: string | null
          compatible_tic: boolean | null
          connecteur: string
          connectivite: string[]
          created_at: string
          fiche_technique_url: string | null
          garantie_ans: number | null
          gestion_dynamique: boolean | null
          id: string
          marque: string
          mid: boolean | null
          nb_phases: number
          nom_commercial: string
          notes: string | null
          ordre: number
          phase: string
          photos: NonNullable<Json>
          prix_public_ttc: number | null
          puissance_kw: number
          reference_constructeur: string | null
          reference_verifiee: boolean
          rfid: boolean | null
          site_officiel_url: string | null
          sku: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actif?: boolean
          autres_fonctions?: string | null
          compatible_tic?: boolean | null
          connecteur?: string
          connectivite?: string[]
          created_at?: string
          fiche_technique_url?: string | null
          garantie_ans?: number | null
          gestion_dynamique?: boolean | null
          id?: string
          marque: string
          mid?: boolean | null
          nb_phases?: number
          nom_commercial: string
          notes?: string | null
          ordre?: number
          phase?: string
          photos?: NonNullable<Json>
          prix_public_ttc?: number | null
          puissance_kw?: number
          reference_constructeur?: string | null
          reference_verifiee?: boolean
          rfid?: boolean | null
          site_officiel_url?: string | null
          sku?: string | null
          updated_at?: string
        }
        Update: {
          actif?: boolean
          autres_fonctions?: string | null
          compatible_tic?: boolean | null
          connecteur?: string
          connectivite?: string[]
          created_at?: string
          fiche_technique_url?: string | null
          garantie_ans?: number | null
          gestion_dynamique?: boolean | null
          id?: string
          marque?: string
          mid?: boolean | null
          nb_phases?: number
          nom_commercial?: string
          notes?: string | null
          ordre?: number
          phase?: string
          photos?: NonNullable<Json>
          prix_public_ttc?: number | null
          puissance_kw?: number
          reference_constructeur?: string | null
          reference_verifiee?: boolean
          rfid?: boolean | null
          site_officiel_url?: string | null
          sku?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      commandes_importees: {
        Row: {
          created_at: string
          created_by: string | null
          empreinte: string
          id: string
          nom: string
          original_path: string
          saisie: NonNullable<Json>
          signe_path: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          empreinte: string
          id?: string
          nom: string
          original_path: string
          saisie?: NonNullable<Json>
          signe_path?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          empreinte?: string
          id?: string
          nom?: string
          original_path?: string
          saisie?: NonNullable<Json>
          signe_path?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      cri_total: {
        Row: {
          rendezvous_id: string
          signature_client: string | null
          signature_technicien: string | null
          updated_at: string
          valeurs: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          rendezvous_id: string
          signature_client?: string | null
          signature_technicien?: string | null
          updated_at?: string
          valeurs?: NonNullable<Json>
        }
        Update: {
          rendezvous_id?: string
          signature_client?: string | null
          signature_technicien?: string | null
          updated_at?: string
          valeurs?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "cri_total_rendezvous_id_fkey"
            columns: ["rendezvous_id"]
            isOneToOne: true
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
        ]
      }
      demande_photos: {
        Row: {
          created_at: string
          demande_id: string
          id: string
          kind: string
          path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          demande_id: string
          id?: string
          kind: string
          path: string
        }
        Update: {
          created_at?: string
          demande_id?: string
          id?: string
          kind?: string
          path?: string
        }
        Relationships: [
          {
            foreignKeyName: "demande_photos_demande_id_fkey"
            columns: ["demande_id"]
            isOneToOne: false
            referencedRelation: "demande_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      demande_rate_limits: {
        Row: {
          created_at: string
          id: string
          ip: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip: string
        }
        Update: {
          created_at?: string
          id?: string
          ip?: string
        }
        Relationships: []
      }
      demande_requests: {
        Row: {
          abonnement_kva: string | null
          code_postal: string
          created_at: string
          distance_m: number | null
          email: string
          formule: string | null
          id: string
          lead_campagne: string | null
          lead_source: string | null
          nb_bornes: number | null
          nom: string
          note_suivi: string | null
          notes: string | null
          page_origine: string | null
          phase: string | null
          profil_client: string | null
          puissance: string | null
          relance_le: string | null
          secteur_pro: string | null
          status: string
          telephone: string
          type_bien: string | null
          type_compteur: string | null
          type_demande: string
          type_installation: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          abonnement_kva?: string | null
          code_postal: string
          created_at?: string
          distance_m?: number | null
          email: string
          formule?: string | null
          id?: string
          lead_campagne?: string | null
          lead_source?: string | null
          nb_bornes?: number | null
          nom: string
          note_suivi?: string | null
          notes?: string | null
          page_origine?: string | null
          phase?: string | null
          profil_client?: string | null
          puissance?: string | null
          relance_le?: string | null
          secteur_pro?: string | null
          status?: string
          telephone: string
          type_bien?: string | null
          type_compteur?: string | null
          type_demande?: string
          type_installation?: string | null
          updated_at?: string
        }
        Update: {
          abonnement_kva?: string | null
          code_postal?: string
          created_at?: string
          distance_m?: number | null
          email?: string
          formule?: string | null
          id?: string
          lead_campagne?: string | null
          lead_source?: string | null
          nb_bornes?: number | null
          nom?: string
          note_suivi?: string | null
          notes?: string | null
          page_origine?: string | null
          phase?: string | null
          profil_client?: string | null
          puissance?: string | null
          relance_le?: string | null
          secteur_pro?: string | null
          status?: string
          telephone?: string
          type_bien?: string | null
          type_compteur?: string | null
          type_demande?: string
          type_installation?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      devis: {
        Row: {
          acompte_pct: number
          client_adresse: string | null
          client_cp_ville: string | null
          client_email: string | null
          client_nom: string
          client_telephone: string | null
          conditions_paiement: string | null
          created_at: string
          created_by: string | null
          date_emission: string
          date_expiration: string
          demande_id: string | null
          facture_id: string | null
          id: string
          last_viewed_at: string | null
          notes: string | null
          numero: string
          objet: string | null
          public_token: string
          remise_pct: number
          rendezvous_id: string | null
          sent_at: string | null
          signataire_nom: string | null
          signature_client: string | null
          signed_at: string | null
          statut: string
          total_ht: number
          total_ht_brut: number
          total_remise: number
          total_ttc: number
          total_tva: number
          updated_at: string
          view_count: number
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          acompte_pct?: number
          client_adresse?: string | null
          client_cp_ville?: string | null
          client_email?: string | null
          client_nom: string
          client_telephone?: string | null
          conditions_paiement?: string | null
          created_at?: string
          created_by?: string | null
          date_emission?: string
          date_expiration?: string
          demande_id?: string | null
          facture_id?: string | null
          id?: string
          last_viewed_at?: string | null
          notes?: string | null
          numero: string
          objet?: string | null
          public_token?: string
          remise_pct?: number
          rendezvous_id?: string | null
          sent_at?: string | null
          signataire_nom?: string | null
          signature_client?: string | null
          signed_at?: string | null
          statut?: string
          total_ht?: number
          total_ht_brut?: number
          total_remise?: number
          total_ttc?: number
          total_tva?: number
          updated_at?: string
          view_count?: number
          viewed_at?: string | null
        }
        Update: {
          acompte_pct?: number
          client_adresse?: string | null
          client_cp_ville?: string | null
          client_email?: string | null
          client_nom?: string
          client_telephone?: string | null
          conditions_paiement?: string | null
          created_at?: string
          created_by?: string | null
          date_emission?: string
          date_expiration?: string
          demande_id?: string | null
          facture_id?: string | null
          id?: string
          last_viewed_at?: string | null
          notes?: string | null
          numero?: string
          objet?: string | null
          public_token?: string
          remise_pct?: number
          rendezvous_id?: string | null
          sent_at?: string | null
          signataire_nom?: string | null
          signature_client?: string | null
          signed_at?: string | null
          statut?: string
          total_ht?: number
          total_ht_brut?: number
          total_remise?: number
          total_ttc?: number
          total_tva?: number
          updated_at?: string
          view_count?: number
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "devis_demande_id_fkey"
            columns: ["demande_id"]
            isOneToOne: false
            referencedRelation: "demande_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devis_rendezvous_id_fkey"
            columns: ["rendezvous_id"]
            isOneToOne: false
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
        ]
      }
      devis_envois: {
        Row: {
          created_at: string
          created_by: string | null
          destinataire: string
          devis_id: string
          id: string
          message: string | null
          resultat: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          destinataire: string
          devis_id: string
          id?: string
          message?: string | null
          resultat?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          destinataire?: string
          devis_id?: string
          id?: string
          message?: string | null
          resultat?: string
        }
        Relationships: [
          {
            foreignKeyName: "devis_envois_devis_id_fkey"
            columns: ["devis_id"]
            isOneToOne: false
            referencedRelation: "devis"
            referencedColumns: ["id"]
          },
        ]
      }
      devis_items: {
        Row: {
          created_at: string
          description: string | null
          devis_id: string
          id: string
          libelle: string
          ordre: number
          prix_unitaire: number
          quantite: number
          tva: number
          unite: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          devis_id: string
          id?: string
          libelle: string
          ordre?: number
          prix_unitaire?: number
          quantite?: number
          tva?: number
          unite?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          devis_id?: string
          id?: string
          libelle?: string
          ordre?: number
          prix_unitaire?: number
          quantite?: number
          tva?: number
          unite?: string
        }
        Relationships: [
          {
            foreignKeyName: "devis_items_devis_id_fkey"
            columns: ["devis_id"]
            isOneToOne: false
            referencedRelation: "devis"
            referencedColumns: ["id"]
          },
        ]
      }
      devis_marges: {
        Row: {
          cout_revient_ht: number
          couts_complets: boolean
          created_at: string
          derogation_motif: string | null
          derogation_par: string | null
          devis_id: string
          distance_m: number | null
          marge_ht: number
          options: NonNullable<Json>
          palier_m: number | null
          prix_vente_ht: number
          produit_id: string | null
          produit_libelle: string
        }
        ComputedFields: never
        Insert: {
          cout_revient_ht: number
          couts_complets?: boolean
          created_at?: string
          derogation_motif?: string | null
          derogation_par?: string | null
          devis_id: string
          distance_m?: number | null
          marge_ht: number
          options?: NonNullable<Json>
          palier_m?: number | null
          prix_vente_ht: number
          produit_id?: string | null
          produit_libelle: string
        }
        Update: {
          cout_revient_ht?: number
          couts_complets?: boolean
          created_at?: string
          derogation_motif?: string | null
          derogation_par?: string | null
          devis_id?: string
          distance_m?: number | null
          marge_ht?: number
          options?: NonNullable<Json>
          palier_m?: number | null
          prix_vente_ht?: number
          produit_id?: string | null
          produit_libelle?: string
        }
        Relationships: [
          {
            foreignKeyName: "devis_marges_devis_id_fkey"
            columns: ["devis_id"]
            isOneToOne: true
            referencedRelation: "devis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devis_marges_produit_id_fkey"
            columns: ["produit_id"]
            isOneToOne: false
            referencedRelation: "catalogue_produits"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          created_at: string
          created_by: string | null
          dossier: string
          hash: string | null
          id: string
          mime: string | null
          nom: string
          original_path: string | null
          public_token: string
          refus_motif: string | null
          refused_at: string | null
          sent_at: string | null
          sent_to: string | null
          signataires: NonNullable<Json>
          signed_at: string | null
          statut: string
          storage_path: string
          taille: number | null
          updated_at: string
          view_count: number
          viewed_at: string | null
          zones: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          dossier?: string
          hash?: string | null
          id?: string
          mime?: string | null
          nom: string
          original_path?: string | null
          public_token?: string
          refus_motif?: string | null
          refused_at?: string | null
          sent_at?: string | null
          sent_to?: string | null
          signataires?: NonNullable<Json>
          signed_at?: string | null
          statut?: string
          storage_path: string
          taille?: number | null
          updated_at?: string
          view_count?: number
          viewed_at?: string | null
          zones?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          created_by?: string | null
          dossier?: string
          hash?: string | null
          id?: string
          mime?: string | null
          nom?: string
          original_path?: string | null
          public_token?: string
          refus_motif?: string | null
          refused_at?: string | null
          sent_at?: string | null
          sent_to?: string | null
          signataires?: NonNullable<Json>
          signed_at?: string | null
          statut?: string
          storage_path?: string
          taille?: number | null
          updated_at?: string
          view_count?: number
          viewed_at?: string | null
          zones?: NonNullable<Json>
        }
        Relationships: []
      }
      donneurs_ordre: {
        Row: {
          actif: boolean
          adresse: string | null
          adresse_livraison: string | null
          autoliquidation: boolean
          charge_affaires_email: string | null
          charge_affaires_nom: string | null
          charge_affaires_telephone: string | null
          cp_ville: string | null
          created_at: string
          delai_paiement_jours: number
          id: string
          nom: string
          notes: string | null
          numero_fournisseur: string | null
          pays: string
          raison_sociale: string | null
          siret: string | null
          tva_intracom: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actif?: boolean
          adresse?: string | null
          adresse_livraison?: string | null
          autoliquidation?: boolean
          charge_affaires_email?: string | null
          charge_affaires_nom?: string | null
          charge_affaires_telephone?: string | null
          cp_ville?: string | null
          created_at?: string
          delai_paiement_jours?: number
          id?: string
          nom: string
          notes?: string | null
          numero_fournisseur?: string | null
          pays?: string
          raison_sociale?: string | null
          siret?: string | null
          tva_intracom?: string | null
          updated_at?: string
        }
        Update: {
          actif?: boolean
          adresse?: string | null
          adresse_livraison?: string | null
          autoliquidation?: boolean
          charge_affaires_email?: string | null
          charge_affaires_nom?: string | null
          charge_affaires_telephone?: string | null
          cp_ville?: string | null
          created_at?: string
          delai_paiement_jours?: number
          id?: string
          nom?: string
          notes?: string | null
          numero_fournisseur?: string | null
          pays?: string
          raison_sociale?: string | null
          siret?: string | null
          tva_intracom?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      facture_items: {
        Row: {
          created_at: string
          description: string | null
          facture_id: string
          id: string
          libelle: string
          ordre: number
          prix_unitaire: number
          quantite: number
          tva: number
          unite: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          facture_id: string
          id?: string
          libelle: string
          ordre?: number
          prix_unitaire?: number
          quantite?: number
          tva?: number
          unite?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          facture_id?: string
          id?: string
          libelle?: string
          ordre?: number
          prix_unitaire?: number
          quantite?: number
          tva?: number
          unite?: string
        }
        Relationships: [
          {
            foreignKeyName: "facture_items_facture_id_fkey"
            columns: ["facture_id"]
            isOneToOne: false
            referencedRelation: "factures"
            referencedColumns: ["id"]
          },
        ]
      }
      factures: {
        Row: {
          acompte_pct: number
          activite: string
          attachement_id: string | null
          autoliquidation: boolean
          bon_commande: string | null
          client_adresse: string | null
          client_cp_ville: string | null
          client_email: string | null
          client_nom: string
          client_telephone: string | null
          conditions_paiement: string | null
          created_at: string
          created_by: string | null
          date_echeance: string
          date_emission: string
          depose_at: string | null
          depose_reference: string | null
          devis_id: string | null
          id: string
          last_viewed_at: string | null
          notes: string | null
          numero: string
          numero_affaire: string | null
          numero_ticket: string | null
          objet: string | null
          paid_at: string | null
          public_token: string
          remise_pct: number
          sent_at: string | null
          statut: string
          total_ht: number
          total_ht_brut: number
          total_remise: number
          total_ttc: number
          total_tva: number
          updated_at: string
          view_count: number
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          acompte_pct?: number
          activite?: string
          attachement_id?: string | null
          autoliquidation?: boolean
          bon_commande?: string | null
          client_adresse?: string | null
          client_cp_ville?: string | null
          client_email?: string | null
          client_nom: string
          client_telephone?: string | null
          conditions_paiement?: string | null
          created_at?: string
          created_by?: string | null
          date_echeance?: string
          date_emission?: string
          depose_at?: string | null
          depose_reference?: string | null
          devis_id?: string | null
          id?: string
          last_viewed_at?: string | null
          notes?: string | null
          numero: string
          numero_affaire?: string | null
          numero_ticket?: string | null
          objet?: string | null
          paid_at?: string | null
          public_token?: string
          remise_pct?: number
          sent_at?: string | null
          statut?: string
          total_ht?: number
          total_ht_brut?: number
          total_remise?: number
          total_ttc?: number
          total_tva?: number
          updated_at?: string
          view_count?: number
          viewed_at?: string | null
        }
        Update: {
          acompte_pct?: number
          activite?: string
          attachement_id?: string | null
          autoliquidation?: boolean
          bon_commande?: string | null
          client_adresse?: string | null
          client_cp_ville?: string | null
          client_email?: string | null
          client_nom?: string
          client_telephone?: string | null
          conditions_paiement?: string | null
          created_at?: string
          created_by?: string | null
          date_echeance?: string
          date_emission?: string
          depose_at?: string | null
          depose_reference?: string | null
          devis_id?: string | null
          id?: string
          last_viewed_at?: string | null
          notes?: string | null
          numero?: string
          numero_affaire?: string | null
          numero_ticket?: string | null
          objet?: string | null
          paid_at?: string | null
          public_token?: string
          remise_pct?: number
          sent_at?: string | null
          statut?: string
          total_ht?: number
          total_ht_brut?: number
          total_remise?: number
          total_ttc?: number
          total_tva?: number
          updated_at?: string
          view_count?: number
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "factures_attachement_id_fkey"
            columns: ["attachement_id"]
            isOneToOne: false
            referencedRelation: "attachements_travaux"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "factures_devis_id_fkey"
            columns: ["devis_id"]
            isOneToOne: false
            referencedRelation: "devis"
            referencedColumns: ["id"]
          },
        ]
      }
      materiel_client: {
        Row: {
          code_lu: string | null
          created_at: string
          designation: string | null
          id: string
          note: string | null
          numero_serie: string
          operateur: string | null
          partenaire_id: string | null
          pose_at: string | null
          recu_at: string | null
          remis_at: string | null
          rendezvous_id: string | null
          retour_at: string | null
          statut: string
          technicien_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code_lu?: string | null
          created_at?: string
          designation?: string | null
          id?: string
          note?: string | null
          numero_serie: string
          operateur?: string | null
          partenaire_id?: string | null
          pose_at?: string | null
          recu_at?: string | null
          remis_at?: string | null
          rendezvous_id?: string | null
          retour_at?: string | null
          statut?: string
          technicien_id?: string | null
          updated_at?: string
        }
        Update: {
          code_lu?: string | null
          created_at?: string
          designation?: string | null
          id?: string
          note?: string | null
          numero_serie?: string
          operateur?: string | null
          partenaire_id?: string | null
          pose_at?: string | null
          recu_at?: string | null
          remis_at?: string | null
          rendezvous_id?: string | null
          retour_at?: string | null
          statut?: string
          technicien_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "materiel_client_partenaire_id_fkey"
            columns: ["partenaire_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materiel_client_rendezvous_id_fkey"
            columns: ["rendezvous_id"]
            isOneToOne: false
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materiel_client_technicien_id_fkey"
            columns: ["technicien_id"]
            isOneToOne: false
            referencedRelation: "mission_techniciens"
            referencedColumns: ["id"]
          },
        ]
      }
      materiel_operateurs: {
        Row: {
          created_at: string
          id: string
          nom: string
          partenaire_id: string
          prefixe: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nom: string
          partenaire_id: string
          prefixe?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          nom?: string
          partenaire_id?: string
          prefixe?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "materiel_operateurs_partenaire_id_fkey"
            columns: ["partenaire_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_notifications: {
        Row: {
          created_at: string
          id: string
          lu_at: string | null
          message: string
          push_at: string | null
          push_verification: string
          rendezvous_id: string
          technicien_id: string
          titre: string
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lu_at?: string | null
          message: string
          push_at?: string | null
          push_verification?: string
          rendezvous_id: string
          technicien_id: string
          titre: string
          type: string
        }
        Update: {
          created_at?: string
          id?: string
          lu_at?: string | null
          message?: string
          push_at?: string | null
          push_verification?: string
          rendezvous_id?: string
          technicien_id?: string
          titre?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_notifications_rendezvous_id_fkey"
            columns: ["rendezvous_id"]
            isOneToOne: false
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_notifications_technicien_id_fkey"
            columns: ["technicien_id"]
            isOneToOne: false
            referencedRelation: "mission_techniciens"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_positions: {
        Row: {
          lat: number
          lng: number
          technicien_id: string
          tournee_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          lat: number
          lng: number
          technicien_id: string
          tournee_id: string
          updated_at?: string
        }
        Update: {
          lat?: number
          lng?: number
          technicien_id?: string
          tournee_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_positions_technicien_id_fkey"
            columns: ["technicien_id"]
            isOneToOne: true
            referencedRelation: "mission_techniciens"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_push_subscriptions: {
        Row: {
          appareil: string | null
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          technicien_id: string
        }
        ComputedFields: never
        Insert: {
          appareil?: string | null
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          technicien_id: string
        }
        Update: {
          appareil?: string | null
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          technicien_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_push_subscriptions_technicien_id_fkey"
            columns: ["technicien_id"]
            isOneToOne: false
            referencedRelation: "mission_techniciens"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_sessions: {
        Row: {
          expires_at: string
          id: string
          secret_hash: string
          technicien_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at?: string
          id?: string
          secret_hash: string
          technicien_id: string
        }
        Update: {
          expires_at?: string
          id?: string
          secret_hash?: string
          technicien_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_sessions_technicien_id_fkey"
            columns: ["technicien_id"]
            isOneToOne: false
            referencedRelation: "mission_techniciens"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_techniciens: {
        Row: {
          actif: boolean
          base_adresse: string | null
          base_lat: number | null
          base_lng: number | null
          bloque_jusque: string | null
          created_at: string
          email_copie: string | null
          id: string
          nom: string
          partenaire_id: string | null
          pin_hash: string | null
          telephone: string | null
          tentatives: number
          token: string
        }
        ComputedFields: never
        Insert: {
          actif?: boolean
          base_adresse?: string | null
          base_lat?: number | null
          base_lng?: number | null
          bloque_jusque?: string | null
          created_at?: string
          email_copie?: string | null
          id?: string
          nom: string
          partenaire_id?: string | null
          pin_hash?: string | null
          telephone?: string | null
          tentatives?: number
          token?: string
        }
        Update: {
          actif?: boolean
          base_adresse?: string | null
          base_lat?: number | null
          base_lng?: number | null
          bloque_jusque?: string | null
          created_at?: string
          email_copie?: string | null
          id?: string
          nom?: string
          partenaire_id?: string | null
          pin_hash?: string | null
          telephone?: string | null
          tentatives?: number
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_techniciens_partenaire_id_fkey"
            columns: ["partenaire_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_tournee_membres: {
        Row: {
          technicien_id: string
          tournee_id: string
        }
        ComputedFields: never
        Insert: {
          technicien_id: string
          tournee_id: string
        }
        Update: {
          technicien_id?: string
          tournee_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_tournee_membres_technicien_id_fkey"
            columns: ["technicien_id"]
            isOneToOne: false
            referencedRelation: "mission_techniciens"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          lien: string | null
          lu_at: string | null
          message: string | null
          meta: NonNullable<Json>
          montant: number | null
          titre: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lien?: string | null
          lu_at?: string | null
          message?: string | null
          meta?: NonNullable<Json>
          montant?: number | null
          titre: string
          type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          lien?: string | null
          lu_at?: string | null
          message?: string | null
          meta?: NonNullable<Json>
          montant?: number | null
          titre?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      partenaire_notifications: {
        Row: {
          created_at: string
          id: string
          lu_at: string | null
          message: string
          partenaire_id: string
          rendezvous_id: string | null
          rubrique: string
          titre: string
          type: string
          verification: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lu_at?: string | null
          message?: string
          partenaire_id: string
          rendezvous_id?: string | null
          rubrique?: string
          titre: string
          type: string
          verification?: string
        }
        Update: {
          created_at?: string
          id?: string
          lu_at?: string | null
          message?: string
          partenaire_id?: string
          rendezvous_id?: string | null
          rubrique?: string
          titre?: string
          type?: string
          verification?: string
        }
        Relationships: [
          {
            foreignKeyName: "partenaire_notifications_partenaire_id_fkey"
            columns: ["partenaire_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partenaire_notifications_rendezvous_id_fkey"
            columns: ["rendezvous_id"]
            isOneToOne: false
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
        ]
      }
      partenaire_sessions: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          partenaire_id: string
          token: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          partenaire_id: string
          token?: string
          user_agent?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          partenaire_id?: string
          token?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "partenaire_sessions_partenaire_id_fkey"
            columns: ["partenaire_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
        ]
      }
      partenaire_transmissions: {
        Row: {
          commentaire: string
          created_at: string
          id: string
          interne_partenaire: boolean
          lecture_at: string | null
          lecture_resultat: Json | null
          lecture_statut: string | null
          mime: string
          mode_integration: string
          nature: string
          nom: string
          partenaire_id: string
          path: string
          rendezvous_id: string | null
          reponse: string
          statut: string
          traite_at: string | null
          traite_par: string | null
        }
        ComputedFields: never
        Insert: {
          commentaire?: string
          created_at?: string
          id?: string
          interne_partenaire?: boolean
          lecture_at?: string | null
          lecture_resultat?: Json | null
          lecture_statut?: string | null
          mime: string
          mode_integration?: string
          nature: string
          nom: string
          partenaire_id: string
          path: string
          rendezvous_id?: string | null
          reponse?: string
          statut?: string
          traite_at?: string | null
          traite_par?: string | null
        }
        Update: {
          commentaire?: string
          created_at?: string
          id?: string
          interne_partenaire?: boolean
          lecture_at?: string | null
          lecture_resultat?: Json | null
          lecture_statut?: string | null
          mime?: string
          mode_integration?: string
          nature?: string
          nom?: string
          partenaire_id?: string
          path?: string
          rendezvous_id?: string | null
          reponse?: string
          statut?: string
          traite_at?: string | null
          traite_par?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "partenaire_transmissions_partenaire_id_fkey"
            columns: ["partenaire_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partenaire_transmissions_rendezvous_id_fkey"
            columns: ["rendezvous_id"]
            isOneToOne: false
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
        ]
      }
      partenaires: {
        Row: {
          acces_sans_code: boolean
          actif: boolean
          adresse: string | null
          base_adresse: string | null
          base_lat: number | null
          base_lng: number | null
          bic: string | null
          contact_nom: string | null
          couleur: string
          cp_ville: string | null
          created_at: string
          delai_paiement_jours: number
          dernier_acces_at: string | null
          email: string | null
          email_copie: string | null
          email_demarrage: boolean
          iban: string | null
          id: string
          intervenants: string[]
          nom: string
          notes: string | null
          owner_user_id: string | null
          pays: string
          pin_defini_at: string | null
          pin_hash: string | null
          raison_sociale: string | null
          retenue_pct: number
          siret: string | null
          suivi_bornes: boolean
          telephone: string | null
          token: string
          tva_intracom: string | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acces_sans_code?: boolean
          actif?: boolean
          adresse?: string | null
          base_adresse?: string | null
          base_lat?: number | null
          base_lng?: number | null
          bic?: string | null
          contact_nom?: string | null
          couleur?: string
          cp_ville?: string | null
          created_at?: string
          delai_paiement_jours?: number
          dernier_acces_at?: string | null
          email?: string | null
          email_copie?: string | null
          email_demarrage?: boolean
          iban?: string | null
          id?: string
          intervenants?: string[]
          nom: string
          notes?: string | null
          owner_user_id?: string | null
          pays?: string
          pin_defini_at?: string | null
          pin_hash?: string | null
          raison_sociale?: string | null
          retenue_pct?: number
          siret?: string | null
          suivi_bornes?: boolean
          telephone?: string | null
          token?: string
          tva_intracom?: string | null
          type?: string
          updated_at?: string
        }
        Update: {
          acces_sans_code?: boolean
          actif?: boolean
          adresse?: string | null
          base_adresse?: string | null
          base_lat?: number | null
          base_lng?: number | null
          bic?: string | null
          contact_nom?: string | null
          couleur?: string
          cp_ville?: string | null
          created_at?: string
          delai_paiement_jours?: number
          dernier_acces_at?: string | null
          email?: string | null
          email_copie?: string | null
          email_demarrage?: boolean
          iban?: string | null
          id?: string
          intervenants?: string[]
          nom?: string
          notes?: string | null
          owner_user_id?: string | null
          pays?: string
          pin_defini_at?: string | null
          pin_hash?: string | null
          raison_sociale?: string | null
          retenue_pct?: number
          siret?: string | null
          suivi_bornes?: boolean
          telephone?: string | null
          token?: string
          tva_intracom?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      prestations: {
        Row: {
          actif: boolean
          created_at: string
          description: string | null
          id: string
          libelle: string
          ordre: number
          prix_unitaire: number
          tva: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actif?: boolean
          created_at?: string
          description?: string | null
          id?: string
          libelle: string
          ordre?: number
          prix_unitaire?: number
          tva?: number
          updated_at?: string
        }
        Update: {
          actif?: boolean
          created_at?: string
          description?: string | null
          id?: string
          libelle?: string
          ordre?: number
          prix_unitaire?: number
          tva?: number
          updated_at?: string
        }
        Relationships: []
      }
      prospects: {
        Row: {
          cible: string | null
          corps_mail: string | null
          created_at: string
          created_by: string | null
          departement: string | null
          dernier_canal: string | null
          email: string | null
          entreprise: string
          envoye_le: string | null
          formulaire_url: string | null
          id: string
          inconnu: string | null
          lot: string | null
          mail_ouvert_le: string | null
          metier: string
          nb_envois: number
          notes: string | null
          objet_mail: string | null
          pourquoi: string | null
          relance_le: string | null
          site_web: string | null
          source_url: string | null
          statut: string
          telephone: string | null
          updated_at: string
          ville: string | null
        }
        ComputedFields: never
        Insert: {
          cible?: string | null
          corps_mail?: string | null
          created_at?: string
          created_by?: string | null
          departement?: string | null
          dernier_canal?: string | null
          email?: string | null
          entreprise: string
          envoye_le?: string | null
          formulaire_url?: string | null
          id?: string
          inconnu?: string | null
          lot?: string | null
          mail_ouvert_le?: string | null
          metier?: string
          nb_envois?: number
          notes?: string | null
          objet_mail?: string | null
          pourquoi?: string | null
          relance_le?: string | null
          site_web?: string | null
          source_url?: string | null
          statut?: string
          telephone?: string | null
          updated_at?: string
          ville?: string | null
        }
        Update: {
          cible?: string | null
          corps_mail?: string | null
          created_at?: string
          created_by?: string | null
          departement?: string | null
          dernier_canal?: string | null
          email?: string | null
          entreprise?: string
          envoye_le?: string | null
          formulaire_url?: string | null
          id?: string
          inconnu?: string | null
          lot?: string | null
          mail_ouvert_le?: string | null
          metier?: string
          nb_envois?: number
          notes?: string | null
          objet_mail?: string | null
          pourquoi?: string | null
          relance_le?: string | null
          site_web?: string | null
          source_url?: string | null
          statut?: string
          telephone?: string | null
          updated_at?: string
          ville?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          appareil: string | null
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          appareil?: string | null
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id?: string
        }
        Update: {
          appareil?: string | null
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      rapport_modeles: {
        Row: {
          actif: boolean
          created_at: string
          donneur_ordre: string
          email_destinataire: string | null
          id: string
          logo_data: string | null
          nom: string
          reseaux: string[]
          structure: NonNullable<Json>
          updated_at: string
          usage_unique: boolean
        }
        ComputedFields: never
        Insert: {
          actif?: boolean
          created_at?: string
          donneur_ordre: string
          email_destinataire?: string | null
          id?: string
          logo_data?: string | null
          nom: string
          reseaux?: string[]
          structure?: NonNullable<Json>
          updated_at?: string
          usage_unique?: boolean
        }
        Update: {
          actif?: boolean
          created_at?: string
          donneur_ordre?: string
          email_destinataire?: string | null
          id?: string
          logo_data?: string | null
          nom?: string
          reseaux?: string[]
          structure?: NonNullable<Json>
          updated_at?: string
          usage_unique?: boolean
        }
        Relationships: []
      }
      rapport_remplis: {
        Row: {
          created_at: string
          id: string
          modele_id: string
          public_token: string
          rendezvous_id: string | null
          sent_at: string | null
          sent_to: string | null
          signataire_nom: string | null
          signature_client: string | null
          signature_technicien: string | null
          signed_at: string | null
          technicien: string | null
          updated_at: string
          valeurs: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          modele_id: string
          public_token?: string
          rendezvous_id?: string | null
          sent_at?: string | null
          sent_to?: string | null
          signataire_nom?: string | null
          signature_client?: string | null
          signature_technicien?: string | null
          signed_at?: string | null
          technicien?: string | null
          updated_at?: string
          valeurs?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: string
          modele_id?: string
          public_token?: string
          rendezvous_id?: string | null
          sent_at?: string | null
          sent_to?: string | null
          signataire_nom?: string | null
          signature_client?: string | null
          signature_technicien?: string | null
          signed_at?: string | null
          technicien?: string | null
          updated_at?: string
          valeurs?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "rapport_remplis_modele_id_fkey"
            columns: ["modele_id"]
            isOneToOne: false
            referencedRelation: "rapport_modeles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rapport_remplis_rendezvous_id_fkey"
            columns: ["rendezvous_id"]
            isOneToOne: false
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
        ]
      }
      rapports: {
        Row: {
          borne_marque: string | null
          borne_modele: string | null
          borne_puissance: string | null
          borne_serie: string | null
          chantier_adresse: string | null
          chantier_cp_ville: string | null
          checklist: NonNullable<Json>
          client_email: string | null
          client_nom: string
          client_telephone: string | null
          created_at: string
          date_intervention: string
          declaration_acceptee: boolean
          devis_id: string | null
          id: string
          mesures: NonNullable<Json>
          numero: string
          observations: string | null
          photos: NonNullable<Json>
          public_token: string
          rendezvous_id: string | null
          reserves: string | null
          signataire_client: string | null
          signature_client: string | null
          signature_client_at: string | null
          signature_technicien: string | null
          signature_technicien_at: string | null
          technicien: string | null
          type: string
          typologie: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          borne_marque?: string | null
          borne_modele?: string | null
          borne_puissance?: string | null
          borne_serie?: string | null
          chantier_adresse?: string | null
          chantier_cp_ville?: string | null
          checklist?: NonNullable<Json>
          client_email?: string | null
          client_nom: string
          client_telephone?: string | null
          created_at?: string
          date_intervention?: string
          declaration_acceptee?: boolean
          devis_id?: string | null
          id?: string
          mesures?: NonNullable<Json>
          numero: string
          observations?: string | null
          photos?: NonNullable<Json>
          public_token?: string
          rendezvous_id?: string | null
          reserves?: string | null
          signataire_client?: string | null
          signature_client?: string | null
          signature_client_at?: string | null
          signature_technicien?: string | null
          signature_technicien_at?: string | null
          technicien?: string | null
          type?: string
          typologie?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          borne_marque?: string | null
          borne_modele?: string | null
          borne_puissance?: string | null
          borne_serie?: string | null
          chantier_adresse?: string | null
          chantier_cp_ville?: string | null
          checklist?: NonNullable<Json>
          client_email?: string | null
          client_nom?: string
          client_telephone?: string | null
          created_at?: string
          date_intervention?: string
          declaration_acceptee?: boolean
          devis_id?: string | null
          id?: string
          mesures?: NonNullable<Json>
          numero?: string
          observations?: string | null
          photos?: NonNullable<Json>
          public_token?: string
          rendezvous_id?: string | null
          reserves?: string | null
          signataire_client?: string | null
          signature_client?: string | null
          signature_client_at?: string | null
          signature_technicien?: string | null
          signature_technicien_at?: string | null
          technicien?: string | null
          type?: string
          typologie?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rapports_devis_id_fkey"
            columns: ["devis_id"]
            isOneToOne: false
            referencedRelation: "devis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rapports_rendezvous_id_fkey"
            columns: ["rendezvous_id"]
            isOneToOne: false
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
        ]
      }
      realisations: {
        Row: {
          created_at: string
          description: string
          id: string
          lieu: string
          photo_path: string | null
          position: number
          publie: boolean
          titre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          lieu?: string
          photo_path?: string | null
          position?: number
          publie?: boolean
          titre: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          lieu?: string
          photo_path?: string | null
          position?: number
          publie?: boolean
          titre?: string
          updated_at?: string
        }
        Relationships: []
      }
      rendezvous: {
        Row: {
          adresse: string
          archive: boolean
          archive_at: string | null
          chantier_commentaire: string | null
          chantier_valide: boolean
          chantier_valide_at: string | null
          chantier_valide_par: string | null
          checklist_materiel: NonNullable<Json>
          client_email: string | null
          client_nom: string
          client_telephone: string | null
          cp_ville: string | null
          created_at: string
          creneau_fin: string | null
          date_a_confirmer: boolean
          date_debut: string
          delai_paiement_jours: number | null
          demande_id: string | null
          demarrage_tardif_motif: string | null
          demarre_at: string | null
          designation: string | null
          distance_km: number | null
          duree_min: number
          duree_trajet_min: number | null
          echeance_paiement: string | null
          echec_at: string | null
          echec_motif: string | null
          etiquettes: string[]
          facture_envoyee_at: string | null
          id: string
          interne_partenaire: boolean
          lat: number | null
          lien_dossier_renvoye_at: string | null
          lng: number | null
          maintenance_type: string | null
          materiel_fourni: NonNullable<Json>
          materiel_maj_at: string | null
          materiel_statut: string
          metrage_inclus_m: number
          metrage_m: number | null
          metrage_reel_m: number | null
          mission_technicien_id: string | null
          montant_ht: number
          montant_propose_at: string | null
          montant_propose_ht: number | null
          montant_propose_note: string | null
          montant_propose_par: string | null
          montant_sous_traitant_ht: number | null
          montant_valide_at: string | null
          nature_dossier: string | null
          notes: string | null
          notif_archive_at: string | null
          notif_fin_at: string | null
          origine: string
          partenaire: string | null
          partenaire_id: string | null
          passage_charge: string | null
          passage_origine_id: string | null
          paye_at: string | null
          phase_installation: string | null
          photos_zip_downloaded_at: string | null
          probleme: boolean
          probleme_note: string | null
          public_token: string
          puissance_borne: string | null
          rdv_client_message: string | null
          rdv_confirme_at: string | null
          rdv_propose_at: string | null
          rdv_refuse_at: string | null
          receptionne_at: string | null
          reseau_client: string | null
          retour_articles: NonNullable<Json>
          retour_complete_at: string | null
          retour_delestage: boolean
          retour_observations: string | null
          retour_repartiteur: boolean
          sous_traitant_id: string | null
          statut: string
          statut_facturation: string
          technicien: string | null
          temps_suivi_depuis: string | null
          temps_travail_secondes: number | null
          termine_at: string | null
          titre: string
          tournee_id: string | null
          tournee_ordre: number | null
          travail_repris_at: string | null
          tva_pct: number
          type: string
          type_pose: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          adresse: string
          archive?: boolean
          archive_at?: string | null
          chantier_commentaire?: string | null
          chantier_valide?: boolean
          chantier_valide_at?: string | null
          chantier_valide_par?: string | null
          checklist_materiel?: NonNullable<Json>
          client_email?: string | null
          client_nom: string
          client_telephone?: string | null
          cp_ville?: string | null
          created_at?: string
          creneau_fin?: string | null
          date_a_confirmer?: boolean
          date_debut: string
          delai_paiement_jours?: number | null
          demande_id?: string | null
          demarrage_tardif_motif?: string | null
          demarre_at?: string | null
          designation?: string | null
          distance_km?: number | null
          duree_min?: number
          duree_trajet_min?: number | null
          echeance_paiement?: string | null
          echec_at?: string | null
          echec_motif?: string | null
          etiquettes?: string[]
          facture_envoyee_at?: string | null
          id?: string
          interne_partenaire?: boolean
          lat?: number | null
          lien_dossier_renvoye_at?: string | null
          lng?: number | null
          maintenance_type?: string | null
          materiel_fourni?: NonNullable<Json>
          materiel_maj_at?: string | null
          materiel_statut?: string
          metrage_inclus_m?: number
          metrage_m?: number | null
          metrage_reel_m?: number | null
          mission_technicien_id?: string | null
          montant_ht?: number
          montant_propose_at?: string | null
          montant_propose_ht?: number | null
          montant_propose_note?: string | null
          montant_propose_par?: string | null
          montant_sous_traitant_ht?: number | null
          montant_valide_at?: string | null
          nature_dossier?: string | null
          notes?: string | null
          notif_archive_at?: string | null
          notif_fin_at?: string | null
          origine?: string
          partenaire?: string | null
          partenaire_id?: string | null
          passage_charge?: string | null
          passage_origine_id?: string | null
          paye_at?: string | null
          phase_installation?: string | null
          photos_zip_downloaded_at?: string | null
          probleme?: boolean
          probleme_note?: string | null
          public_token?: string
          puissance_borne?: string | null
          rdv_client_message?: string | null
          rdv_confirme_at?: string | null
          rdv_propose_at?: string | null
          rdv_refuse_at?: string | null
          receptionne_at?: string | null
          reseau_client?: string | null
          retour_articles?: NonNullable<Json>
          retour_complete_at?: string | null
          retour_delestage?: boolean
          retour_observations?: string | null
          retour_repartiteur?: boolean
          sous_traitant_id?: string | null
          statut?: string
          statut_facturation?: string
          technicien?: string | null
          temps_suivi_depuis?: string | null
          temps_travail_secondes?: number | null
          termine_at?: string | null
          titre: string
          tournee_id?: string | null
          tournee_ordre?: number | null
          travail_repris_at?: string | null
          tva_pct?: number
          type?: string
          type_pose?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          adresse?: string
          archive?: boolean
          archive_at?: string | null
          chantier_commentaire?: string | null
          chantier_valide?: boolean
          chantier_valide_at?: string | null
          chantier_valide_par?: string | null
          checklist_materiel?: NonNullable<Json>
          client_email?: string | null
          client_nom?: string
          client_telephone?: string | null
          cp_ville?: string | null
          created_at?: string
          creneau_fin?: string | null
          date_a_confirmer?: boolean
          date_debut?: string
          delai_paiement_jours?: number | null
          demande_id?: string | null
          demarrage_tardif_motif?: string | null
          demarre_at?: string | null
          designation?: string | null
          distance_km?: number | null
          duree_min?: number
          duree_trajet_min?: number | null
          echeance_paiement?: string | null
          echec_at?: string | null
          echec_motif?: string | null
          etiquettes?: string[]
          facture_envoyee_at?: string | null
          id?: string
          interne_partenaire?: boolean
          lat?: number | null
          lien_dossier_renvoye_at?: string | null
          lng?: number | null
          maintenance_type?: string | null
          materiel_fourni?: NonNullable<Json>
          materiel_maj_at?: string | null
          materiel_statut?: string
          metrage_inclus_m?: number
          metrage_m?: number | null
          metrage_reel_m?: number | null
          mission_technicien_id?: string | null
          montant_ht?: number
          montant_propose_at?: string | null
          montant_propose_ht?: number | null
          montant_propose_note?: string | null
          montant_propose_par?: string | null
          montant_sous_traitant_ht?: number | null
          montant_valide_at?: string | null
          nature_dossier?: string | null
          notes?: string | null
          notif_archive_at?: string | null
          notif_fin_at?: string | null
          origine?: string
          partenaire?: string | null
          partenaire_id?: string | null
          passage_charge?: string | null
          passage_origine_id?: string | null
          paye_at?: string | null
          phase_installation?: string | null
          photos_zip_downloaded_at?: string | null
          probleme?: boolean
          probleme_note?: string | null
          public_token?: string
          puissance_borne?: string | null
          rdv_client_message?: string | null
          rdv_confirme_at?: string | null
          rdv_propose_at?: string | null
          rdv_refuse_at?: string | null
          receptionne_at?: string | null
          reseau_client?: string | null
          retour_articles?: NonNullable<Json>
          retour_complete_at?: string | null
          retour_delestage?: boolean
          retour_observations?: string | null
          retour_repartiteur?: boolean
          sous_traitant_id?: string | null
          statut?: string
          statut_facturation?: string
          technicien?: string | null
          temps_suivi_depuis?: string | null
          temps_travail_secondes?: number | null
          termine_at?: string | null
          titre?: string
          tournee_id?: string | null
          tournee_ordre?: number | null
          travail_repris_at?: string | null
          tva_pct?: number
          type?: string
          type_pose?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rendezvous_demande_id_fkey"
            columns: ["demande_id"]
            isOneToOne: false
            referencedRelation: "demande_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rendezvous_mission_technicien_id_fkey"
            columns: ["mission_technicien_id"]
            isOneToOne: false
            referencedRelation: "mission_techniciens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rendezvous_partenaire_id_fkey"
            columns: ["partenaire_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rendezvous_passage_origine_id_fkey"
            columns: ["passage_origine_id"]
            isOneToOne: false
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rendezvous_sous_traitant_id_fkey"
            columns: ["sous_traitant_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
        ]
      }
      rendezvous_fiches: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          mime: string | null
          nom: string
          path: string
          rendezvous_id: string
          resume: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          mime?: string | null
          nom: string
          path: string
          rendezvous_id: string
          resume?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          mime?: string | null
          nom?: string
          path?: string
          rendezvous_id?: string
          resume?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rendezvous_fiches_rendezvous_id_fkey"
            columns: ["rendezvous_id"]
            isOneToOne: false
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
        ]
      }
      rendezvous_photos: {
        Row: {
          categorie: string
          created_at: string
          id: string
          legende: string | null
          path: string
          rendezvous_id: string
          source: string
        }
        ComputedFields: never
        Insert: {
          categorie?: string
          created_at?: string
          id?: string
          legende?: string | null
          path: string
          rendezvous_id: string
          source?: string
        }
        Update: {
          categorie?: string
          created_at?: string
          id?: string
          legende?: string | null
          path?: string
          rendezvous_id?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "rendezvous_photos_rendezvous_id_fkey"
            columns: ["rendezvous_id"]
            isOneToOne: false
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
        ]
      }
      seo_page_override_history: {
        Row: {
          after: NonNullable<Json>
          before: Json | null
          created_at: string
          id: string
          idempotency_key: string | null
          path: string
        }
        ComputedFields: never
        Insert: {
          after: NonNullable<Json>
          before?: Json | null
          created_at?: string
          id?: string
          idempotency_key?: string | null
          path: string
        }
        Update: {
          after?: NonNullable<Json>
          before?: Json | null
          created_at?: string
          id?: string
          idempotency_key?: string | null
          path?: string
        }
        Relationships: []
      }
      seo_page_overrides: {
        Row: {
          content_html: string | null
          h1: string | null
          images: NonNullable<Json>
          json_ld: Json | null
          json_ld_mode: string
          meta_description: string | null
          path: string
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content_html?: string | null
          h1?: string | null
          images?: NonNullable<Json>
          json_ld?: Json | null
          json_ld_mode?: string
          meta_description?: string | null
          path: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          content_html?: string | null
          h1?: string | null
          images?: NonNullable<Json>
          json_ld?: Json | null
          json_ld_mode?: string
          meta_description?: string | null
          path?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      sorank_webhook_deliveries: {
        Row: {
          created_at: string
          event: string
          idempotency_key: string
          response_body: Json | null
          response_status: number | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          idempotency_key: string
          response_body?: Json | null
          response_status?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          event?: string
          idempotency_key?: string
          response_body?: Json | null
          response_status?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      sous_traitant_documents: {
        Row: {
          categorie: string
          created_at: string
          expire_le: string | null
          id: string
          mime: string
          montant_ht: number | null
          nom: string
          numero: string | null
          partenaire_id: string
          path: string
          paye_at: string | null
          rendezvous_ids: string[]
        }
        ComputedFields: never
        Insert: {
          categorie: string
          created_at?: string
          expire_le?: string | null
          id?: string
          mime: string
          montant_ht?: number | null
          nom: string
          numero?: string | null
          partenaire_id: string
          path: string
          paye_at?: string | null
          rendezvous_ids?: string[]
        }
        Update: {
          categorie?: string
          created_at?: string
          expire_le?: string | null
          id?: string
          mime?: string
          montant_ht?: number | null
          nom?: string
          numero?: string | null
          partenaire_id?: string
          path?: string
          paye_at?: string | null
          rendezvous_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "sous_traitant_documents_partenaire_id_fkey"
            columns: ["partenaire_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
        ]
      }
      sous_traitant_echanges: {
        Row: {
          auteur: string
          created_at: string
          fichier_nom: string | null
          fichier_path: string | null
          fil_id: string | null
          id: string
          message: string
          partenaire_id: string
          sujet: string
        }
        ComputedFields: never
        Insert: {
          auteur: string
          created_at?: string
          fichier_nom?: string | null
          fichier_path?: string | null
          fil_id?: string | null
          id?: string
          message?: string
          partenaire_id: string
          sujet: string
        }
        Update: {
          auteur?: string
          created_at?: string
          fichier_nom?: string | null
          fichier_path?: string | null
          fil_id?: string | null
          id?: string
          message?: string
          partenaire_id?: string
          sujet?: string
        }
        Relationships: [
          {
            foreignKeyName: "sous_traitant_echanges_fil_id_fkey"
            columns: ["fil_id"]
            isOneToOne: false
            referencedRelation: "sous_traitant_echanges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sous_traitant_echanges_partenaire_id_fkey"
            columns: ["partenaire_id"]
            isOneToOne: false
            referencedRelation: "partenaires"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_bon_chantiers: {
        Row: {
          bon_id: string
          rendezvous_id: string
        }
        ComputedFields: never
        Insert: {
          bon_id: string
          rendezvous_id: string
        }
        Update: {
          bon_id?: string
          rendezvous_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_bon_chantiers_bon_id_fkey"
            columns: ["bon_id"]
            isOneToOne: false
            referencedRelation: "stock_bons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_bon_chantiers_rendezvous_id_fkey"
            columns: ["rendezvous_id"]
            isOneToOne: false
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_bons: {
        Row: {
          created_at: string
          created_by: string | null
          date_bon: string
          donneur_ordre: string
          id: string
          notes: string | null
          numero: string | null
          photo_path: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          date_bon?: string
          donneur_ordre: string
          id?: string
          notes?: string | null
          numero?: string | null
          photo_path?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date_bon?: string
          donneur_ordre?: string
          id?: string
          notes?: string | null
          numero?: string | null
          photo_path?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      stock_lignes: {
        Row: {
          article: string
          bon_id: string
          created_at: string
          id: string
          ordre: number
          prix_unitaire: number | null
          quantite: number
          reference: string | null
          rendezvous_id: string | null
          unite: string
        }
        ComputedFields: never
        Insert: {
          article: string
          bon_id: string
          created_at?: string
          id?: string
          ordre?: number
          prix_unitaire?: number | null
          quantite?: number
          reference?: string | null
          rendezvous_id?: string | null
          unite?: string
        }
        Update: {
          article?: string
          bon_id?: string
          created_at?: string
          id?: string
          ordre?: number
          prix_unitaire?: number | null
          quantite?: number
          reference?: string | null
          rendezvous_id?: string | null
          unite?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_lignes_bon_id_fkey"
            columns: ["bon_id"]
            isOneToOne: false
            referencedRelation: "stock_bons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_lignes_rendezvous_id_fkey"
            columns: ["rendezvous_id"]
            isOneToOne: false
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_sorties: {
        Row: {
          created_at: string
          id: string
          ligne_id: string
          par: string | null
          quantite: number
          rendezvous_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ligne_id: string
          par?: string | null
          quantite: number
          rendezvous_id: string
        }
        Update: {
          created_at?: string
          id?: string
          ligne_id?: string
          par?: string | null
          quantite?: number
          rendezvous_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_sorties_ligne_id_fkey"
            columns: ["ligne_id"]
            isOneToOne: false
            referencedRelation: "stock_lignes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_sorties_rendezvous_id_fkey"
            columns: ["rendezvous_id"]
            isOneToOne: false
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
        ]
      }
      tarification_couts: {
        Row: {
          id: number
          updated_at: string
          valeurs: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id?: number
          updated_at?: string
          valeurs?: NonNullable<Json>
        }
        Update: {
          id?: number
          updated_at?: string
          valeurs?: NonNullable<Json>
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      voirie_autorisations: {
        Row: {
          autorite: string | null
          created_at: string
          created_by: string | null
          date_demande: string | null
          date_fin: string | null
          date_obtention: string | null
          document_path: string | null
          id: string
          notes: string | null
          reference: string | null
          rendezvous_id: string
          statut: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          autorite?: string | null
          created_at?: string
          created_by?: string | null
          date_demande?: string | null
          date_fin?: string | null
          date_obtention?: string | null
          document_path?: string | null
          id?: string
          notes?: string | null
          reference?: string | null
          rendezvous_id: string
          statut?: string
          updated_at?: string
        }
        Update: {
          autorite?: string | null
          created_at?: string
          created_by?: string | null
          date_demande?: string | null
          date_fin?: string | null
          date_obtention?: string | null
          document_path?: string | null
          id?: string
          notes?: string | null
          reference?: string | null
          rendezvous_id?: string
          statut?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "voirie_autorisations_rendezvous_id_fkey"
            columns: ["rendezvous_id"]
            isOneToOne: false
            referencedRelation: "rendezvous"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      alerter_partenaire: {
        Args: {
          _message: string
          _rdv: string
          _rubrique?: string
          _titre: string
          _type: string
        }
        Returns: undefined
      }
      cles_intervenant: {
        Args: { _nom: string; _tech: string }
        Returns: string[]
      }
      cles_liste_intervenants: { Args: { _noms: string[] }; Returns: string[] }
      creer_attachement_ts: {
        Args: {
          _bon_commande?: string
          _document_id: string
          _initial_id: string
          _lignes: Json
        }
        Returns: string
      }
      demande_du_contact: {
        Args: { p_email: string; p_telephone: string }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      identite_finance_partenaire: {
        Args: { _client: string; _partenaire: string }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      regrouper_attachements_commande: {
        Args: {
          p_base: string
          p_commande: string
          p_ids: string[]
          p_montant: number
        }
        Returns: string
      }
      sous_traitant_des_intervenants: {
        Args: { _cles: string[] }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "staff" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "staff", "user"],
    },
  },
} as const
