# Journal des versions

Les changements visibles de Batonator, version par version. Format inspiré de
[Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), numéros en [SemVer](https://semver.org/lang/fr/).

## [1.2.0] — 2026-10-15

La version « Bento ludique » : nouvel accueil, quatre thèmes au choix, et on fête chaque paquet de cinq.

### Ajouté

- **Accueil en bento** : le roi du moment en grand (ses bâtons, sa progression vers le prochain paquet),
  le classement complet, la série en cours de l’équipe et son record, le Rewind, « À noter » et les
  derniers bâtons (#37).
- **« Paquet complet ! »** : une célébration au 5e bâton d’un collègue (puis au 10e, au 15e…) (#37).
- **Thèmes au choix**, chacun en clair et en sombre, avec ses propres mots (titres, accroches,
  célébration) :
  - **Arcade néon** : borne d’arcade, HIGH SCORE, Combo, STAGE CLEAR (#39) ;
  - **Néo-brutal** : bordures épaisses, ombres dures, couleurs franches (#40) ;
  - **Album de stickers** : autocollants, ruban adhésif, tampon « POURRI » (#41).
- **Avatars aux couleurs du thème** (#44).

### Modifié

- Le look d’origine devient le thème **Tableau** ; **Shortways** suit le même système (#37).
- Le sélecteur de style s’appelle « Thème », la bascule clair / sombre « Mode sombre » (#37).
- README refait, avec une capture par thème (#42).
- En thème Arcade néon, l’en-tête tient sur une ligne sur grand écran ; le héros de l’accueil ne laisse
  plus de grand vide (#44).

### Corrigé

- La notification « Annuler » passait sous le contenu de certaines tuiles (#44).
- Avec une grande équipe et des noms longs, la page débordait sur téléphone et le bouton
  « Mettre le bâton » sortait de l’écran ; les formulaires défilent désormais (#44).
- Le bouton principal du thème Album de stickers bougeait au survol et devenait difficile à cliquer (#44).

### Qualité

- Contraste vérifié pour chaque thème, en clair et en sombre, sur les 5 navigateurs de la CI.
- Nouveaux tests e2e : notification au-dessus des tuiles et formulaire utilisable avec une grande
  équipe, dans chaque thème.

## [1.1.0] — 2026-10-15

### Ajouté

- Bascule clair / sombre (#23) et style **Shortways** aux couleurs de la charte (#24).
- Mettre un bâton depuis la ligne d’un collègue ou son profil, retour au tableau avec la ligne mise
  en évidence (#33).
- Formulaire allégé : auteur en pastilles, détails repliés, messages d’erreur en français (#32).
- Encadré « À noter » pour voter d’un geste (#34), podium du Top 10 (#28), avatars par initiales (#31).

### Modifié

- Thème sombre en ardoise anthracite (#22), en-tête mobile sur une ligne et bouton flottant (#27),
  Stats recadrées (#29), polices servies par l’app au lieu de Google Fonts (#30).
- Un seul verbe : « Mettre un bâton » (#26) ; cibles tactiles de 44 px (#25).

### Corrigé

- Le membre connecté est marqué « toi » au lieu d’un soulignement qui ressemblait à une faute (#19).

## [1.0.0] — 2026-10-13

Première version en ligne : bâtons, Indice de Pourritude, Top 10, Rewind, Stats, export CSV,
connexion par compte d’entreprise (Cloudflare Access), journal d’événements en ajout seul et
sauvegarde chiffrée chaque nuit.

[1.2.0]: https://github.com/Irony42/Batonator/releases/tag/v1.2.0
[1.1.0]: https://github.com/Irony42/Batonator/releases/tag/v1.1.0
[1.0.0]: https://github.com/Irony42/Batonator/releases/tag/v1.0.0
