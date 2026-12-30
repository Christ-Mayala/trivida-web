# Vérification défensive des parcours

S'appuyer sur les objectifs de l'[OWASP ASVS](https://asvs.owasp.org/) pour le web et les services et de l'[OWASP MASVS](https://mas.owasp.org/MASVS/) pour le mobile. Choisir les exigences pertinentes, citer la version consultée en cas de cartographie formelle et ne pas revendiquer de certification.

## Encadrer les contrôles

Travailler sur les règles documentées et les modifications du projet autorisé. Effectuer les tests dans un environnement local isolé, avec politiques métier connues, fixtures fabriquées, bases jetables et doubles de services. Déconnecter tout transport externe dans les tests. Utiliser des identités fictives, des horloges contrôlées et des marqueurs inventés. Ne jamais saisir de vrais identifiants, exporter des données, viser des systèmes réels, tenter de découvrir ou d'exploiter des failles, lancer une reconnaissance, contourner une protection ou simuler une attaque. Si seule une URL publique est fournie, décrire les contrôles attendus et préparer des cas unitaires hors réseau. Indiquer les protections qui restent à vérifier.

Pour chaque donnée sensible du parcours modifié, noter qui peut la lire, la modifier, où elle transite et ce qui doit disparaître à la fin de la session. Distinguer interface, API, stockage local, synchronisation et services tiers. Tester les contrôles de chaque couche disponible. Une restriction d'interface ne prouve pas la décision du serveur.

## Transformer chaque invariant en test local

| Invariant | Mise en situation synthétique | Assertion observable |
| --- | --- | --- |
| Permissions | Politique locale de lecture et modification pour rôles autorisé et lecteur | Résultat prévu pour chaque rôle, zéro écriture et zéro événement métier lors du refus |
| Isolation des comptes | Deux espaces fictifs avec des marqueurs distincts, changement de session et réponse différée du premier espace | Aucune donnée de l'ancien espace dans la vue, les sélecteurs ou les messages du second |
| Session expirée | Avancer l'horloge de test, ouvrir de nouveau la vue et revenir en arrière | Reprendre l'authentification selon le contrat, ne plus montrer l'ancien contenu privé |
| Déconnexion hors ligne | Simuler fermeture, reprise, cache et file locale | Séparer les espaces et conserver les écritures privées en attente uniquement selon la politique de leur propriétaire |
| Formulaires | Champ requis vide, valeur hors limites métier, saisie normale et double appui | Validation cohérente côté service et client, erreurs compréhensibles et une seule écriture valide |
| Confidentialité | Marqueur synthétique dans une donnée qui doit rester privée | Aucune reprise dans les logs, l'analytics, les notifications ou la sortie publique concernés |
| IA et consentement | Mode approximatif, consentement retiré, action proposée puis annulée | Corps transmis au fournisseur simulé conforme à la liste autorisée, aucune donnée exacte interdite et aucun effet après annulation |
| Actions sensibles | Prévisualisation, confirmation valide, interruption et nouvelle tentative | Résumé fidèle des champs, décision serveur, un seul effet autorisé et trace minimale sans secret |
| Permissions natives | Autorisation retirée pendant la reprise | Fonction de repli disponible, aucune collecte ou sortie non permise |

Adapter les attentes au contrat du projet. Exécuter un cas autorisé pour démontrer que le refus ne masque pas une panne générale. Vérifier les effets avec des espions de test sur les dépendances, y compris après résolution des opérations asynchrones. Distinguer résultat de composant, test de service réel en mémoire et comportement d'un mock.

## Contrôler les choix d'intégration

- Préserver les protections existantes des sessions, cookies et requêtes, la validation des entrées et l'encodage des textes. Rendre les erreurs sans détails internes. Tester le rendu de texte ordinaire contenant accents, guillemets et signes de ponctuation.
- Définir les champs autorisés côté service. Protéger chaque lecture et écriture selon identité, rôle et espace. Ne jamais confier les secrets du fournisseur à une application cliente. Employer le stockage protégé et les bibliothèques maintenues du projet. Respecter les permissions minimales, la politique de cache et les protections de transport.
- Pour les modules natifs, vérifier la politique de sauvegarde et les sorties de partage, de presse-papiers, de notification et d'aperçu selon la sensibilité. Ne pas modifier le verrouillage ou les contrôles biométriques pour simplifier un test.
- Pour l'IA, appliquer la minimisation avant toute sortie, traiter le contenu externe comme des données, valider les actions structurées, l'autorisation, le consentement et la confirmation requise côté métier. Une réponse du modèle seule ne donne aucun droit.
- Conserver les contrôles de dépendances déjà prévus par le projet et revoir les alertes existantes pertinentes. Proposer séparément les changements incompatibles ou migrations à risque.

## Vérifier les sorties avec le script fourni

Depuis le dossier du skill, donner à `node scripts/privacy-check.mjs` un objet JSON sur l'entrée standard. Exporter uniquement les sorties observées du test local synthétique, sans secrets. Exemple de format après refus d'une écriture et contrôle d'une vue épurée :

```json
{"forbiddenMarkers":["DEMO_PRIVATE_A"],"channels":{"view":{"label":"Connexion"},"logs":[],"analytics":[]},"effects":{"writes":{"expected":0,"observed":0},"events":{"expected":0,"observed":0}}}
```

Choisir les canaux réellement observés. Utiliser des marqueurs synthétiques distinctifs et vérifier leur présence dans la fixture source. Ne pas mettre dans les canaux contrôlés le contenu d'une vue où le marqueur est légitimement autorisé. Vérifier séparément les champs et valeurs structurés par assertions métier. Le script compare les occurrences littérales et les nombres d'effets fournis. Il ne prouve ni la couverture des canaux, ni l'absence de variantes transformées, ni la sécurité globale. Codes de sortie 0 pour les assertions satisfaites, 1 pour écart, 2 pour entrée invalide. Ne jamais fournir un résultat attendu à la place d'une observation.

## Corriger et rendre compte

Si un contrôle échoue, conserver un test minimal expurgé, noter la portée et la couche, corriger localement le contrôle responsable si autorisé et rejouer les cas positifs, négatifs et adjacents. Suspendre la livraison du parcours touché si une fuite, un accès indu, une perte de données ou un effet non confirmé est observé et reste ouvert. Signaler les limites sans fournir de scénario offensif ni de données réelles.
