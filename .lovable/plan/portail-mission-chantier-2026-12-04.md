# Portail Mission chantier

## Objectif
Séparer le travail sur le terrain de la gestion de l’entreprise : vous gardez le Planning complet ; chaque technicien invité accède seulement à ses rendez-vous programmés et affectés.

L’import gratuit vient d’être corrigé : lecture de plusieurs clients et feuilles, sélection globale et choix explicite entre les dossiers d’un même client. Les anciens chantiers terminés restent protégés. Les photos difficiles à lire peuvent toujours nécessiter une correction manuelle ; aucune lecture IA automatique.

## 1. Inviter et affecter
- Inviter un technicien depuis l’espace professionnel, partager son accès personnel et pouvoir le révoquer.
- Affecter les rendez-vous et l’ordre de passage depuis le Planning existant, sans recopier les dossiers.
- Interdire l’accès aux factures, prix, partenaires, clients non affectés et outils de gestion, y compris par un lien direct.
- Conserver les accès partenaires existants sans les transformer en accès techniciens.

## 2. Un écran terrain simple
- Premier chantier du jour en haut, puis liste des prochaines étapes.
- Heure, client, adresse, téléphone, matériel et consignes ; actions Appeler, Itinéraire, Commencer, Reprendre, Travaux partiellement réalisés et Clôturer.
- Photos et PV des seuls chantiers affectés, en réutilisant les règles existantes.
- Arrêt du temps lors d’une suspension ; chantier suivant proposé à la clôture avec distance et durée estimées.
- Carte agrandissable montrant uniquement ses chantiers affectés.

## 3. Retrouver un collègue de la même tournée
- Partage de position activé volontairement pendant le travail et désactivable à tout moment.
- Voir seulement les collègues appartenant à la même tournée, conformément à votre choix.
- Un clic sur le collègue affiche son nom, l’heure de sa dernière position, le trajet routier estimé et le bouton de navigation.
- Signaler clairement une position ancienne ; ne jamais la présenter comme une position actuelle.
- Ne partager ni les autres dossiers du collègue ni les informations commerciales.

## 4. Limites à afficher honnêtement
- Le suivi fonctionne lorsque l’application peut transmettre la position ; sur téléphone, le partage en arrière-plan n’est pas garanti par une application web.
- Si la position ou le réseau est indisponible, afficher la dernière mise à jour et proposer la navigation vers le chantier.
- Les rappels dans l’application ne sont pas des notifications garanties téléphone verrouillé ; toute notification hors application exige l’autorisation du technicien et une vérification sur téléphone réel.

## Détails techniques
- Réutiliser les dossiers et les tournées existants ; associer les comptes invités à une identité de technicien, indépendamment des donneurs d’ordre et sous-traitants.
- Contrôler chaque lecture et modification côté serveur ; cacher le menu seul ne suffit pas. Rôles séparés et politiques d’accès limitées aux missions affectées.
- Définir une appartenance explicite des techniciens aux tournées : le nom ou la proximité géographique ne donne aucun accès.
- Stocker seulement la dernière position utile, avec horodatage et état du partage ; supprimer/invalider les positions périmées et couper l’accès après révocation.
- Réutiliser la carte et le calcul routier existants, sans annoncer un temps exact de circulation.

## Vérification avant mise en service
- Deux comptes techniciens et un compte responsable : chacun voit seulement les données autorisées, même par un lien direct.
- Invitation, affectation, démarrage, suspension, reprise, photos, PV et clôture testés de bout en bout.
- Collègue de la même tournée visible, collègue d’une autre tournée inaccessible ; partage coupé et accès révoqué vérifiés.
- Vérification téléphone et ordinateur, sans modifier les dossiers réels ni les états de facturation.

Le portail n’est pas encore mis en service : ce plan définit la séparation des accès avant sa réalisation.