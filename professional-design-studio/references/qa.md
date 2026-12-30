# Recette et preuves

## Choisir une matrice proportionnée

- Pour le web, couvrir un petit écran (320 ou 360), un mobile courant (390), une tablette (768), un portable (1280) et un grand écran (1440 ou plus) selon disponibilité. Ajouter un point de chaque côté des ruptures qui modifient la navigation. Tester zoom texte et réagencement, clavier, tactile, souris et mouvement réduit. Examiner le contenu réel de la page jusqu'au pied.
- Pour une application native, viser les deux plateformes demandées avec au moins un écran compact, texte agrandi, reprise, clavier logiciel et état hors ligne. Indiquer modèle, version et environnement réels. Un viewport étroit ne valide pas une application installée.
- Pour les deux, prendre les mêmes fixtures et vérifier parcours nominal, vide, chargement lent, retour, refus, erreur récupérable, réussite et répétition. Tester les états intermédiaires d'animation et l'arrivée directe par lien lorsque pertinent.
- Pour les contrôles sensibles, appliquer le guide de sécurité. Couper les appels réels pendant les tests synthétiques.

## Vérifier la qualité du rendu

Viser [WCAG 2.2 niveau AA](https://www.w3.org/TR/WCAG22/) pour le web. Pour les critères applicables, vérifier contraste 4,5:1 du texte courant, 3:1 du grand texte et 3:1 des éléments essentiels d'interface. Contrôler explicitement liens, erreurs, focus visible non masqué et libellés. Vérifier le fond réellement composé dans chaque état. Réserver l'outil de contraste aux paires de couleurs opaques unies. Examiner séparément les dégradés et transparences. Préférer des zones tactiles confortables, viser environ 44 pt sur iOS et 48 dp sur Android. Ne pas assimiler ces objectifs ergonomiques à une certification.

Vérifier le sens de lecture au clavier et au lecteur d'écran lorsqu'ils sont disponibles. Rendre accessibles le nom, le rôle, l'état et la valeur. Doubler la couleur et les gestes par un repère explicite. Pour un graphique, donner tendance et valeurs clés en texte. Confirmer la lisibilité des plus longues chaînes, des devises, du texte agrandi et des états d'erreur.

## Exécuter et comparer

1. Reprendre les commandes déjà définies dans le manifeste et la CI. Exécuter les tests pertinents, le contrôle des types et le build adaptés aux changements. Distinguer les échecs préexistants de ceux introduits.
2. Utiliser les outils disponibles et autorisés. Capturer avant/après avec mêmes données, dimensions et position. Attendre polices et données stables pour comparer les captures. Geler uniquement les effets non déterministes dans la suite visuelle et vérifier le mouvement séparément. Examiner les écarts avant d'accepter une nouvelle référence.
3. Pour le web, comparer poids initial, chargement, décalages et réactivité. Repères [Core Web Vitals](https://web.dev/articles/vitals) au 75e percentile terrain, par segment mobile et ordinateur : LCP ≤ 2,5 s, INP ≤ 200 ms et CLS ≤ 0,1. Étiqueter séparément les mesures de laboratoire. Pour le natif, indiquer démarrage, fluidité des listes et reprise seulement si observés.
4. Pour chaque défaut, indiquer impact, emplacement, état observé, correction et preuve de retest expurgée. Bloquer une conclusion favorable si une tâche essentielle reste impossible, si un défaut de confidentialité subsiste ou si le build de la cible est cassé. Continuer les autres contrôles indépendants.
5. Livrer un tableau court « Parcours | Plateforme | Contrôle | Résultat | Preuve ou limite ». Marquer chaque cas réussi, échoué, non vérifié ou sans objet. Distinguer test réel, revue visuelle et simulation. Ne pas compenser un défaut critique par un score moyen.
