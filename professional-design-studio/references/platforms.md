# Web, PWA et applications mobiles

## Cartographier avant de modifier

Pour chaque tâche, relier point d'entrée, autorisation, source de vérité, action, résultat, retour et état après relance. Repérer les écrans réellement partagés. Tenir une petite matrice web large / web étroit / Android / iOS avec les colonnes disponibles. Rendre explicite une plateforme absente. Préserver les routes, historiques, liens profonds, règles de validation et l'état des formulaires.

## Choisir les composants par contexte

| Besoin | Web large | Écran étroit ou natif |
| --- | --- | --- |
| Accès fréquent | Barre latérale ou navigation horizontale | Destinations fréquentes accessibles au pouce, secondaires dans un menu clair |
| Données denses | Colonnes alignées, tri et filtres visibles | Résumé par ligne, détail ouvrable, critères actifs visibles, tri et filtre accessibles |
| Action critique | Formulaire et récapitulatif côte à côte si utile | Une décision par étape si nécessaire, récapitulatif et action visibles avec clavier |
| Comparaison | Graphique, valeurs et légende | Valeur clé, tendance en texte, détail accessible au toucher, sans dépendance au survol |
| Modification | Panneau ou page, focus restauré à la fermeture | Feuille ou écran dédié, retour système prévisible, brouillon protégé |

Partager vocabulaire, tokens de rôle, formatage, schémas et logique. Adapter densité, navigation et gestes à la plateforme. Pour une suppression, proposer une annulation réelle si possible, sinon une confirmation proportionnée au risque. Empêcher les doubles envois sans faire disparaître l'état d'erreur.

## Web et PWA

- Repérer routes et garde-fous, rendu serveur éventuel, feuille globale, composants du projet, stockage, worker et cache. Circonscrire les styles publics pour éviter les régressions dans l'espace connecté. Conserver les URL et le comportement du bouton précédent.
- Employer du HTML sémantique, de vrais liens et boutons et des champs étiquetés. Pour les dialogues, gérer l'entrée du focus, sa circulation, Échap et la restauration au déclencheur. Fermer le menu mobile après navigation. Vérifier le premier et le dernier élément au clavier.
- Déclencher les changements de disposition au point de rupture du contenu. Réserver les dimensions des médias, autoriser le retour à la ligne et limiter le défilement horizontal à une zone explicitement justifiée. Ne pas masquer un débordement globalement.
- Pour une PWA, vérifier le premier démarrage à froid, la mise à jour depuis la version précédente et le retour hors ligne. Préserver les écritures en attente et les migrations existantes. Garder le cache public distinct de l'état utilisateur.

## React Native, Expo, Flutter et interfaces natives

- Respecter le routeur, les conventions de thèmes et les composants existants. En React Native/Expo, utiliser les primitives natives, les zones sûres et la gestion du clavier du projet. En Flutter, utiliser le thème, les contraintes locales, SafeArea et les sémantiques. Ne pas transposer directement le DOM ou les animations CSS.
- Tester encoche, barre système, grand texte, paysage, petit écran, clavier ouvert, retour Android et geste retour iOS. Rendre la validation visible si la zone basse se réduit. Prévoir une action alternative aux gestes complexes et les libellés pour TalkBack ou VoiceOver.
- Vérifier autorisation accordée, refusée et révoquée. Donner une explication contextuelle et une solution de repli. Tester mise en arrière-plan, reprise, interruption d'une confirmation, expiration et redémarrage. Protéger les données privées dans les aperçus selon la politique du produit.
- Pour une liste longue, utiliser la virtualisation existante, des clés stables et le chargement incrémental. Préserver la position de lecture et les filtres lors du retour. Mesurer sur une version optimisée pendant une interaction réelle si possible.
- Pour les données locales, vérifier initialisation avant lecture, pagination, reprise hors ligne, prévention des doublons et résolution des conflits selon les règles métier. Distinguer « enregistré localement », « synchronisation en attente » et « confirmé ». Éviter tout effacement de données réelles.
