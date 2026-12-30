# Trivida Web — revue de l’espace connecté, 29 décembre 2026

## Périmètre et architecture

Les 21 entrées de navigation et les deux sous-pages utilisent le layout privé Next.js. Celui-ci conserve la garde d’accès, le verrouillage et les fournisseurs de données. AppShell gère la navigation et les informations de session. Les composants de ui.tsx sont partagés. La couche studio.css est chargée par le layout privé. Aucun nouveau paquet, changement de contrat HTTP, migration de stockage ou modification de l’application mobile native.

## Parcours et décisions de conception

| Pages | Travail réalisé |
| --- | --- |
| Accueil | Séparation entre le solde et les flux du mois. Les deux barres comparent les revenus et les dépenses à la plus grande des deux valeurs positives, distinctement du budget. Elles disparaissent en l’absence de flux positifs. Les chiffres textuels restent accessibles. |
| Transactions, nouvelle transaction | Hiérarchie des indicateurs, filtres et liste, mise en avant du montant, focus des champs, annonce des erreurs communes. |
| Épargne, budget, dettes, flux récurrents | Contraste du récapitulatif, alignement des chiffres, rythme des cartes et actions mobiles. |
| Business, équipe, clients, factures | Groupe dédié dans la navigation, panneaux et états vides partagés, séparation visuelle des en-têtes. |
| Assistant, rapports, prévision | Suggestions interactives, mise en évidence de la saisie, titres, indicateurs et barres de filtres. |
| Simulateurs, calculatrice, notes | Présentation des outils, contrôles segmentés et résultats, surfaces adaptées aux états sans données. |
| Paramètres, PIN, abonnement | Nom de profil sur plusieurs lignes, formule issue du même libellé que l’abonnement, dialogues natifs et formulaires. |
| Synchronisation, guide, à propos | Statuts hors ligne et erreurs dans la barre supérieure, bandeaux de synthèse et organisation des cartes de lecture. |

Les changements propres aux pages passent en grande partie par les styles et composants partagés. Le thème conserve les couleurs sémantiques existantes. Les surfaces utilisent une bordure légère, des rayons adaptatifs et des chiffres tabulaires. Les courbes décoratives, les transitions des commandes et les barres respectent la préférence de mouvement réduit. La recherche locale filtre les titres sans tenir compte des accents. Entrée ouvre le premier résultat. Échap ferme le dialogue. Les six raccourcis mobiles restent disponibles.

## Protocole reproductible

Depuis la racine, lancer `node tests/studio.mjs` avec Chrome installé et le serveur local déjà disponible sur le port 3000. STUDIO_PORT peut remplacer ce port. Le test crée un contexte Chrome vierge, bloque les service workers, intercepte les API locales et bloque les domaines externes. Les requêtes de lecture des ressources web locales sont autorisées. Les résultats et captures sont temporaires. Le fichier privacy.json est destiné au script privacy-check.mjs du skill.

Les données synthétiques comportent un revenu de 650 000 XAF et deux dépenses de 45 000 et 122 000 XAF. Le résultat attendu est de 483 000 XAF. Les autres modules sont majoritairement examinés à vide. Les visites guidées automatiques sont désactivées dans le contexte de test.

## Contrôles de conception

- Sur la zone la plus claire testée du menu, les titres de groupe passent de 4,39 à 5,47 pour 1. L’entrée active atteint 10,31 pour 1. Le blanc sur le vert profond atteint 13,40 pour 1. Mesures ponctuelles par contrast.py.
- Les captures intermédiaires ont montré une icône sombre sur fond sombre dans l’assistant, un en-tête rétréci, le nom de profil tronqué et un badge ELITE fixe même avec un compte gratuit. Corrections dans les styles privés et mutualisation de displayPlan.
- Le test du dialogue de profil a signalé une perte de focus. Le composant Modal mémorise le déclencheur et le cible à la fermeture lorsque celui-ci existe toujours.
- Une compilation intermédiaire a détecté une erreur de syntaxe durant l’extraction du libellé de formule. La fonction TypeScript complète est maintenant dans subscriptionPlans.ts.

## Limites

Le contrôle de largeur compare la largeur du document au viewport et ne constitue pas une vérification de chaque cellule ou texte interne. Les captures montrent la première fenêtre visible. Chrome sur ordinateur simule les dimensions mobiles. Safari iOS, appareil Android physique, lecteurs d’écran, installation PWA, clavier virtuel, paiement, fournisseur IA, connexion OAuth, restauration de PIN, synchronisation multi-appareils et opérations réelles de modification ou suppression ne sont pas validés. Aucune conclusion sur la sécurité du serveur réel ne peut être tirée des réponses simulées. Les parcours et états métier ne sont pas couverts exhaustivement.

## Résultats finaux

- Build web Next.js réussi dans une copie isolée. La route locale /dashboard répond en HTTP 200 sur le port 3000.
- 23 pages × 7 largeurs (320, 390, 768, 900, 901, 1280 et 1440 px) à 850 px de hauteur. 161 contrôles sans dépassement horizontal du document ni exception JavaScript remontée. 46 captures de revue, ordinateur clair à 1280 et mobile sombre à 390 avec mouvement réduit.
- Redirection anonyme, refus simulé puis connexion simulée, solde attendu, formule gratuite, profil au clavier, focus dans le dialogue puis retour après Échap, montant vide refusé, recherche mobile sans accents, Ctrl K et déconnexion validés.
- privacy-check.mjs a confirmé un refus sur un attendu et aucune occurrence du marqueur privé dans la console et le texte de connexion après déconnexion. git diff --check sans anomalie.
- L’aperçu utilise l’API locale sur le port 5000. Seul Playwright intercepte cette API. Aucun compte personnel utilisé. Aucun commit ni publication.
