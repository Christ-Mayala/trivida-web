# Chorégraphier et mesurer le mouvement

## Donner une fonction à chaque animation

Pour chaque séquence, préciser le déclencheur, la cible, les états initial et final, la durée, le rythme, l'interruption, le mode réduit et le coût attendu. Utiliser les durées suivantes comme points de départ ajustables.

| Rôle | Durée indicative | Comportement recherché |
| --- | --- | --- |
| Pression, sélection | 90–160 ms | Retour immédiat, conserver le focus |
| Changement de vue | 180–300 ms | Préserver l'élément repère et permettre un retour rapide |
| Titre éditorial | 380–650 ms | Révéler par ligne, décaler la suivante de 50–90 ms |
| Graphique | 450–800 ms | Tracer une fois et maintenir la valeur finale accessible |
| Transition liée au scroll | Progression bornée | Accompagner le geste sans imposer sa vitesse |

Ne jamais retarder une action pour finir une animation. Interrompre proprement une transition lors d'une nouvelle demande. Ne pas faire lire chaque image d'un compteur à un lecteur d'écran. Préférer l'annonce unique de la valeur finale.

## Concevoir une signature

- Lier le mouvement à un objet du produit. Par exemple, faire passer la même courbe d'un aperçu au détail, ou ouvrir une ligne de facture en récapitulatif. Tester l'état initial, le milieu et la fin. Éviter les sauts de largeur et la perte de contexte en revenant en arrière.
- Pour une narration au scroll, borner la progression à la section concernée. Sur écran court, retirer l'épinglage si le contenu dépasse. Conserver le défilement natif, la navigation par ancre et le focus. Prévoir l'affichage complet si le script échoue.
- Réserver la 3D à une fonction lisible. Composer une caméra, des matériaux, des ombres et une profondeur cohérents. Préparer une vue de secours légère avec les actions conservées. Limiter la résolution selon la charge et libérer textures et géométries.
- Réutiliser d'abord les outils présents. Pour le web, préférer CSS ou WAAPI pour les composants simples, Motion ou GSAP pour une orchestration qui le justifie, Three.js ou équivalent pour une scène nécessaire. Pour le natif, utiliser le moteur compatible avec la stack. Éviter deux moteurs concurrents sur la même propriété.
- Respecter la préférence système et le réglage local de réduction du mouvement. Supprimer parallaxe, déplacements amples et boucles automatiques en mode réduit. Offrir une pause aux contenus prolongés. Garder les fonctions accessibles sans mouvement, au tactile et au clavier.

## Protéger les performances

Mesurer le parcours courant avant et après. Éviter les ressources bloquantes superflues au premier rendu. Charger tôt le média principal et différer les sections lourdes. Dimensionner les images, limiter les graisses de polices, regrouper lectures et écritures de layout, privilégier transform et opacity lorsque adaptés. Désactiver le calcul hors champ ou écran non actif. Nettoyer événements, timers, animations et objets GPU après navigation.

Sur mobile, distinguer ralentissement du rendu, attente réseau et chargement de données. Comparer les saccades, la réactivité et l'occupation mémoire sur plusieurs ouvertures et fermetures. Simplifier l'effet qui coûte le plus, puis remesurer dans les mêmes conditions.
