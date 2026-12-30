# Sessions et confidentialité Trivida — 29 décembre 2026

## Fonctionnement du Web

Le navigateur utilise toujours la connexion et l’inscription historiques de Trivida. Le premier jeton de renouvellement passe brièvement en mémoire, puis Next.js l’échange contre un nouveau jeton via la route de rotation propre au Web. Le navigateur conserve ce dernier dans un cookie HttpOnly, SameSite Strict, limité à /api/session et Secure sauf en HTTP sur la boucle locale. Le jeton d’accès Web de dix minutes reste en stockage local. La migration des anciennes sessions retire le jeton de renouvellement du stockage local après succès.

La case « Rester connecté » conserve le cookie sept jours après chaque rotation. Sans cette option, c’est un cookie de session, dont la restauration dépend du navigateur. Les appels authentifiés et une vérification périodique préparent le renouvellement dans la dernière minute. Une réponse 401 déclenche une tentative de renouvellement et une nouvelle tentative de la requête. Les onglets utilisent Web Locks lorsque disponible. Une indisponibilité réseau seule ne provoque pas de purge. Un refus définitif de renouvellement retire les jetons, ramène à la connexion et laisse les données locales en attente sur cet appareil. Le changement de compte est bloqué si des écritures restent à synchroniser. Un PIN déjà configuré verrouille l’écran après cinq minutes d’inactivité.

Dans les paramètres, chaque entrée correspond à un jeton de renouvellement enregistré. Les anciens clients peuvent apparaître sous « Autre appareil ». Les entrées ne constituent pas une preuve de présence en ligne. La révocation interdit le prochain renouvellement. Un jeton d’accès déjà émis reste utilisable jusqu’à son échéance. Les anciennes versions mobiles conservent leur propre durée et leur route de déconnexion globale. En cas de déconnexion locale hors ligne, la révocation distante ne peut être garantie.

## Confidentialité

Quatre choix sont synchronisés entre navigateurs du même compte. Les modifications en attente sont reprises à la reconnexion. Le chat vérifie les choix avant l’envoi. Si la vérification échoue, le texte reste disponible pour un nouvel essai. Les résultats financiers bruts, descriptions de transactions et noms d’objectifs ont été retirés du résumé automatique. Les montants sont arrondis. Les catégories, dates, progressions et score peuvent toujours être transmis avec autorisation. La question saisie peut elle-même contenir des chiffres.

Le retrait du partage limite la requête IA au message courant et aux consignes générales. Une révision du consentement fixe une nouvelle limite pour le contexte de conversation. L’historique conservé ne fait pas l’objet d’une suppression rétroactive. Les statistiques comptent les ouvertures par onglet sur le compte avec autorisation, sans question, montant ni chemin. La synchronisation de ces quatre choix concerne les clients Web. L’application native continue de lire ses préférences locales.

## Périmètre dryApi

Les routes supplémentaires sont sous /auth/web dans le module Trivida. La rotation remplace atomiquement le jeton précédent. Le quota de rotation est séparé de la connexion. La collection TrividaWebState contient préférences, compteur et métadonnées. La suppression du compte efface aussi cet état. Ni le noyau commun, ni le schéma User partagé, ni les routes mobiles existantes ne changent de contrat.

## Tests locaux

- Build Next.js dans une copie isolée et git diff --check dans les deux dépôts.
- MongoDB temporaire et Express local. Les suites de parcours (7/7), espaces multi-comptes (6/6) et rétention (7/7) passent. Deux attentes obsolètes ont été corrigées dans le test de parcours. Il contrôle désormais le refus Business gratuit avant le succès payant et trois demandes IA gratuites suivies de trois refus. Aucun tarif ou quota de production modifié.
- Le test dryApi tests/integration/trivida.web.check.js valide les contrats, les refus, la rotation, la révocation ciblée puis globale, la conservation de la session mobile lors de la déconnexion Web et le contrôle du compteur.
- En lançant ce même script avec --fixture, la base temporaire répond sur 127.0.0.1:3501. Utiliser uniquement une copie Web isolée sur 127.0.0.1:3500 avec NEXT_PUBLIC_API_URL=http://127.0.0.1:3501/api/v1/trivida. Le test tests/web-session.mjs vérifie deux navigateurs, deux onglets, les cookies, une rotation unique, le changement de consentement, les montants, le PIN, la révocation et le maintien d’une opération locale. Les services hors authentification, dont le fournisseur IA, sont simulés.
- tests/studio.mjs, avec STUDIO_PORT=3500 et requêtes simulées, passe les 161 contrôles de largeur sur 23 pages. Le script de confidentialité ne relève pas le marqueur de test dans les canaux contrôlés.
- Les sept suites natives auth-session, sync-session, analytics-privacy, intel-permissions-audit, intel-chat-wiring, conversation-sync-queue et profile-sync passent sans modification du mobile.

## Limites et mise en service

Aucun appareil physique, fournisseur externe, paiement ou environnement de production testé. Une tentative SMTP vers le serveur de test local sur 127.0.0.1:1025 a été refusée durant la suite Business. La livraison des courriels ne fait pas partie des validations. Les autres applications connectées à dryApi n’ont pas été testées individuellement.

Mettre en service les routes dryApi avant le Web. Next.js doit exécuter la route serveur /api/session derrière HTTPS avec l’hôte d’origine conservé. Vérifier ensuite le proxy, les cookies et les limites de débit en préproduction. Les ports temporaires 3500 et 3501 ont été arrêtés. Les serveurs existants 3000 et 5000 n’ont pas été remplacés. Aucun commit, push ou déploiement.
