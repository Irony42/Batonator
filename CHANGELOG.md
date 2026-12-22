# Journal des versions

Les changements visibles de Batonator, version par version. Format inspiré de
[Keep a Changelog](https://keepachangelog.com/fr/1.1.0/), numéros en [SemVer](https://semver.org/lang/fr/).

## [1.19.0] — 2026-12-22

La version « Tricoté main ».

### Ajouté

- **Pull moche** a son décor et son ouverture : le pull de l’équipe se tricote à l’écran, le nez du
  renne s’allume, l’étiquette dit la composition du jour, puis quelqu’un tire sur le fil et tout se
  détricote sur la page.
- Dans les marges, des décorations de feutrine se balancent quand la souris les pousse, un sapin
  clignote et un bonhomme de neige en pull moche suit la souris du regard. Il neige partout, et la
  souris chasse les flocons.
- Le score du meneur est une boule dorée, les bâtons du paquet des cadeaux ; vrais sucres d’orge,
  neige sur les tuiles, nœud sur le Bêtisier, bandeau jacquard en haut des fenêtres et des diapos,
  décorations accrochées à la carte du mois.

### Corrigé

- La carte du mois et les photos ne sont plus pixelisées dans le thème Pull moche.

## [1.18.0] — 2026-12-22

La version « Coup de neuf ».

### Ajouté

- **Les quatre premiers thèmes ont leur décor et leur ouverture**, une fois par jour. Un clic, une
  touche ou la molette et le tableau est là ; rien ne bouge si le système demande moins
  d’animations.
- **Tableau** : le feutre écrit « Batonator », cinq bâtons, la phrase du jour, puis un coup d’éponge
  découvre la page. Des gribouillis se dessinent et s’effacent dans les marges, la souris laisse un
  trait de feutre. Cadre vissé, rebord avec ses feutres, aimants, post-it scotché, chiffre entouré
  en rouge ; à la craie sur l’ardoise la nuit.
- **Arcade néon** : le tube s’allume, le titre tombe, une pièce, « PLAYER 1 READY ». Des envahisseurs
  descendent les marges et un petit vaisseau, que la souris pilote, défend la page. Le paquet se
  compte en vies, la jauge de combo chauffe, une cassette attend dans le Replay.
- **Néo-brutal** : cinq aplats de couleur et le nom tamponné dessus, barré d’un bâton. De grosses
  formes se cognent dans les marges et la souris les bouscule. Trame, code-barres, bandeaux noirs et
  ruban de chantier.
- **Album de stickers** : une pochette se déchire, les stickers s’envolent, puis la couverture de
  l’album s’ouvre. D’autres se collent dans les marges et se soulèvent sous la souris. Le meneur est
  une brillante, le classement une page perforée aux cases numérotées.

### Corrigé

- Néo-brutal : l’étiquette au-dessus du titre des diapos du Rewind était noire sur noir.

## [1.17.0] — 2026-12-22

La version « Le plus court chemin ».

### Ajouté

- **Thème Shortways enrichi** : un réseau comme celui du logo vit derrière le tableau, branché sur
  les tuiles. Des signaux partent du logo et prennent le plus court chemin : vers chaque tuile à
  l’ouverture, vers celle que l’on survole, et de temps en temps vers une autre.
- **La couverture** : le thème s’ouvre sur le bleu de la charte et ses icônes en filigrane, avec le
  logo et la phrase du jour, puis le « o » s’ouvre en iris sur la page. Un clic, une touche ou la
  molette et le tableau est là. Pas d’ouverture si le système demande moins d’animations.
- Le cinquième bâton est un lien entre deux nœuds, les paquets sont des étapes numérotées, la série
  une ligne de nœuds. Le meneur, les diapos du Rewind, sa carte et « Parcours terminé ! » suivent,
  avec des mots à eux.

### Corrigé

- Plus de barre de défilement sur les bâtons du classement quand la fenêtre est étroite.
- Le Rewind dit « d’octobre » et « d’août », plus « de octobre », dans tous les thèmes.

## [1.16.0] — 2026-12-22

La version « Quatre saisons ».

### Ajouté

- **Thème Saison** : un seul thème qui suit les saisons tout seul. Derrière le tableau, la même
  vallée peinte change au printemps, en été, en automne et en hiver, le jour (mode clair) et la
  nuit (mode sombre) : cerisiers en fleurs et lanternes, papillons et lucioles, feuilles mortes et
  citrouilles, neige et aurore boréale.
- **La saison arrive** : à l’ouverture, la vallée de la saison passée laisse place à celle du jour,
  dans un coup de vent, sous le nom de la saison et le dicton du mois. Un clic, une touche ou la
  molette et le tableau est là. L’ouverture est plus courte à partir de la deuxième de la journée.
- Les tuiles vivent avec elle : pâquerettes, coquelicots, champignons ou neige et glaçons poussent
  dessus, les feuilles s’y posent et s’envolent sous la souris, et quelqu’un habite le classement.
- À chaque saison ses mots, sa carte de Rewind et ses bâtons : tiges en fleurs, glaces à l’eau,
  brindilles, bâtons de ski. Rien ne bouge si le système demande moins d’animations.
- `?apercu=printemps`, `ete`, `automne` ou `hiver` dans l’adresse montre une autre saison.

## [1.15.0] — 2026-12-17

La version « Bonne année ».

### Ajouté

- **Bonne année sur Teams** : chaque 2 janvier à 9 h, Batonator souhaite la bonne année à
  l’équipe dans le canal Teams, « 🥂 Bonne année 2027, Shortways ! », avec un bouton pour
  découvrir le thème de janvier.

### Modifié

- `@hono/node-server` passe en 2.1.12 (mise à jour de sécurité, #93).

## [1.14.0] — 2026-12-14

La version « Déjà au tableau ? ».

### Ajouté

- **Même blague, deux bâtons ?** Dans le formulaire « Mettre un bâton », dès qu’on choisit l’auteur,
  Batonator dit ce qu’il a reçu ces 10 dernières minutes : « Sam s’est pris un bâton il y a 2
  minutes (de Lou) : « … » ». Au choix : « C’est la même, j’annule » ou « C’est une autre blague :
  mettre le bâton ». Une blague secrète reste secrète (#101).
- Un bâton mis pendant qu’on remplissait le formulaire (même dans la minute où son donneur peut
  encore l’annuler) est rattrapé à l’envoi : le formulaire le montre et demande de confirmer.

## [1.13.0] — 2026-12-14

La version « Nouvel an ».

### Ajouté

- **Thème Nouvel an**, de saison : proposé du 1er au 31 janvier, il est celui de tout le monde
  jusqu’à ce qu’on ait vu son accueil. Le 1er février, chacun retrouve son thème d’avant.
- **La surprise du Nouvel an** : à la première visite de janvier, un compte à rebours, l’année en
  or sous les feux d’artifice et les confettis, puis le choix de l’ambiance du mois, ou « Garder
  mon thème habituel ». Une fois par an.
- Deux ambiances : **Minuit doré** en sombre (ciel étoilé, feux d’artifice à chaque arrivée, verre
  fumé, or qui brille, bâtons en cierges magiques qui crépitent) et **Champagne** en clair (ivoire
  et nacre, bulles qui montent, le roi du moment dans une coupe de champagne). Les tuiles entrent
  une à une. Rien ne bouge si le système demande moins d’animations.
- Ses mots : le roi du réveillon, le palmarès, la série pétillante, les étoiles du réveillon,
  « Bouquet final ! » à chaque paquet de cinq, et la carte du Rétro aux couleurs du thème.
- `?apercu=nouvel-an` dans l’adresse montre le Nouvel an avant janvier.

### Modifié

- Les thèmes de saison partagent une même règle : hors saison, qui avait gardé Pull moche ou
  Nouvel an retrouve le thème qu’il avait avant (Tableau s’il n’en avait pas choisi).

## [1.12.1] — 2026-12-08

### Modifié

- Le thème Pull moche ne se choisit plus que du 1er au 31 décembre. Le reste de l’année, il
  disparaît des choix, et qui l’avait gardé retrouve le thème Tableau.

## [1.12.0] — 2026-12-08

La version « Pull moche ».

### Ajouté

- **Thème Pull moche**, en clair (laine crème) et en sombre (nuit de Noël) : tuiles tricotées avec
  leur couture, bandeau jacquard de sapins et de flocons, neige qui tombe derrière le tableau
  (immobile si le système demande moins d’animations). Les bâtons du roi du moment sont des sucres
  d’orge, noués d’un ruban vert au cinquième.
- Ses mots : le Père Fouettard de la blague, la liste des pas sages, la guirlande en cours (une
  ampoule par jour), le bêtisier, et « Hotte pleine ! » à chaque paquet de cinq.
- Les badges deviennent des boules de Noël, et la carte du Rewind existe aussi en pull moche.

## [1.11.0] — 2026-11-26

La version « À plusieurs voix ».

### Ajouté

- **Une blague à plusieurs** : un bâton peut viser jusqu’à 5 auteurs pour une même blague (« La
  blague s’est faite à plusieurs ? » dans le formulaire). Chacun prend le bâton, au classement,
  dans les limites du jour, le Rewind, le calendrier et les badges. Ça reste une seule blague :
  une seule note, une seule place au Top 10, un seul message Teams (« Sam et Lou se sont pris un
  bâton »). Aucun des auteurs ne la note (#96).

## [1.10.0] — 2026-11-19

La version « Salle des trophées ».

### Ajouté

- **Badges** : une quarantaine de trophées pour les petits blagueurs les plus investis, calculés à
  partir de tout l’historique : le Bûcheron (de la Brindille à la Forêt domaniale), Hat-trick,
  À encadrer, Juge implacable, Lundi matin, Papillote d’or… certains à niveaux, quelques-uns
  secrets (une énigme tant que personne ne les a trouvés). Chacun montre combien de membres de
  l’équipe l’ont.
- **Vitrine et salle des trophées** sur la page d’un membre : trois badges épinglés, puis tous les
  badges, avec la progression vers le prochain niveau. « Modifier ma vitrine » choisit les badges
  épinglés et le titre affiché sous son nom.
- « Nouveau badge ! » : un petit message, qui ne bloque rien, quand on en décroche un. La première
  visite dit combien on en avait déjà sans le savoir.
- Le badge le plus rare de chacun à côté de son nom, dans le classement.
- Chaque thème habille les badges à sa façon : feutre (Tableau), pin’s émaillé (Shortways),
  pixels (Arcade néon), tampon (Néo-brutal), sticker (Album de stickers).

### Modifié

- **Les séries comptent en jours ouvrés** : un samedi ou un dimanche sans bâton ne casse plus la
  série en cours, ni le record du calendrier, ni celui du Rewind.

## [1.10.0] — 2026-11-19

La version « Dans le bon sens ».

### Modifié

- **Les notes changent de sens** : 1 pour la blague la plus nulle, 5 pour la meilleure (« Nulle à
  pleurer », « Pourrie », « Bof », « Pas mal », « Drôle, en vrai »). Les votes déjà donnés sont
  convertis (un ancien 5 « Légendaire » devient un 1), rien n’est perdu.
- **Deux Top 10** : les blagues les plus pourries (les pires notes) et les meilleures blagues,
  chacun à son adresse (`#/top` et `#/top/meilleures`).
- Rewind : la blague signature et la blague de la période sont les pires notes, et l’équipe a
  aussi sa meilleure blague du mois ou de l’année.
- Une page ouverte avant la mise à jour ne peut plus voter : elle demande de recharger, pour ne
  pas enregistrer une note à l’envers.

## [1.9.0] — 2026-11-05

La version « Mise en situation ».

### Modifié

- **Le contexte passe avant la blague**, pour la mettre en situation : un encadré « Le contexte »
  au-dessus du post-it sur la page de la blague et dans le Rewind, et une ligne d’amorce au-dessus
  de la blague dans les derniers bâtons, la page d’un membre et le Top 10.
- Pour mettre un bâton ou modifier une blague, le contexte se saisit avant la blague, hors de
  « Plus de détails » : « De quoi on parlait ? Pour que la blague se comprenne. »
- Export CSV : la colonne Contexte vient avant la colonne Blague.

### Corrigé

- L’espace manquait dans le bouton « Modifier la blague · encore 24 h ».

## [1.8.0] — 2026-11-05

La version « Errare humanum est ».

### Ajouté

- **Modifier une blague** : l’auteur de la blague et celui qui a mis le bâton peuvent corriger son
  texte et son contexte pendant 24 h, depuis la page de la blague (« Modifier la blague · encore
  23 h »). Les votes déjà faits sont conservés, et la blague affiche ensuite « modifiée ».
  Personne d’autre ne peut la modifier, et un bâton annulé ne se modifie plus.

## [1.7.0] — 2026-11-03

La version « Secret défense ».

### Ajouté

- **Blague secret défense 🤐** : une blague trop borderline peut être classée secret défense, en
  cochant la case au moment de mettre le bâton, ou plus tard depuis la page de la blague. Seuls
  l’auteur de la blague, la personne qui a mis le bâton et les témoins la lisent ; les autres
  voient « Blague classée secret défense 🤐 », partout et dans l’export CSV. L’auteur ou la
  personne qui a mis le bâton peut lever le secret (#83).
- Le bâton compte toujours. Mais on ne note pas une blague secrète, elle n’entre ni dans le
  Top 10 ni dans le Rewind, et elle n’est pas annoncée sur Teams.

### Modifié

- Le téléchargement de l’historique complet (`/api/export`) est réservé à la sauvegarde
  automatique. L’export CSV reste ouvert à tous.

### Corrigé

- Quand la session de connexion a expiré, l’appli le dit et propose de se reconnecter, au lieu
  d’afficher un tableau injoignable (#82).

### À savoir

- Masquer n’est pas effacer : le texte d’une blague secrète reste dans l’historique et dans les
  sauvegardes.

## [1.6.2] — 2026-10-27

### Corrigé

- Thème Album de stickers : sur la page d’un membre, le titre « Les blagues de … » se plaçait à
  côté du lien « ← Tableau » au lieu de passer en dessous (#80).

## [1.6.1] — 2026-10-23

### Modifié

- Une fois connecté, ton nom en haut de la page mène à ta page : tes blagues, tes étoiles et
  « Changer ma photo ».

## [1.6.0] — 2026-10-23

La version « Photos de profil ».

### Ajouté

- **Photo de profil** : chacun peut mettre sa photo à la place du rond avec ses initiales, depuis
  sa propre page (« Changer ma photo »), avec un aperçu et un recadrage carré. « Retirer ma photo »
  ramène les initiales. La photo s’affiche partout : tableau, classement, derniers bâtons, étoiles,
  page d’un membre, formulaires et en-tête, dans les cinq thèmes (#72).
- On ne change que sa propre photo. Elle est réduite dans le navigateur (256 × 256) et servie par
  l’appli elle-même : aucune image ne vient d’un service tiers.

### À savoir

- Les photos ne font pas partie des sauvegardes : après une restauration, chacun retrouve ses
  initiales et remet sa photo. Une photo remplacée ou retirée est effacée.

## [1.5.0] — 2026-10-22

La version « Partage » : ton Rewind sort du tableau blanc, façon Spotify Wrapped.

### Ajouté

- **Lien vers un Rewind** : « Copier le lien » donne l’adresse de ton Rewind (mois ou année). Tout
  collègue connecté peut l’ouvrir ; il le lit avec ton prénom à la place du « tu ». L’app reste
  derrière la connexion d’entreprise : rien n’est public (#69).
- **Carte à partager** : « Partager ma carte » dessine une image de ton Rewind, en story
  (1080 × 1920) ou en carré (1080 × 1080) : ton nom, la période, tes bâtons reçus, ton rang, ta plus
  longue série et ton archétype, avec sa petite phrase. Elle existe dans les cinq thèmes, en clair
  ou en sombre, et prend ton thème par défaut. Sur téléphone, le menu de partage s’ouvre ; sur
  ordinateur, on la télécharge en PNG (#69).
- La carte ne cite jamais un collègue : ni duo, ni podium, ni blague. On rit des blagues, pas des
  personnes.

### Modifié

- Sur le Rewind d’un collègue, sa moyenne des notes données reste privée.

## [1.4.1] — 2026-10-22

### Corrigé

- Quand le roi du moment boucle un paquet (5, 10, 15 bâtons…), sa tuile disait « encore 0 pour le
  1e paquet ». Elle annonce maintenant le paquet complet, dans la voix de chaque thème (#70).
- « 1er » au lieu de « 1e » partout où les thèmes comptent les paquets et les bâtons.

## [1.4.0] — 2026-10-22

### Modifié

- Celui qui met le bâton peut maintenant noter la blague, comme tout le monde (#67). Seul l’auteur
  de la blague ne la note pas, y compris quand il s’est dénoncé lui-même.
- En contrepartie, celui qui met le bâton ne voit plus la moyenne d’emblée : comme pour les autres,
  elle s’affiche après son vote. Ses bâtons apparaissent aussi dans les blagues à noter.

## [1.3.1] — 2026-10-22

### Corrigé

- Une blague écrite sur plusieurs lignes s’affichait sur une seule ligne. Les retours à la ligne
  sont maintenant respectés partout : derniers bâtons, page de la blague, page d’un membre, Top 10,
  Rewind, ainsi que le contexte et le pourquoi des étoiles (#66).

### Qualité

- Nouveau test e2e qui reproduit #66.
- Le test qui vérifie que tous les types d’événement sont couverts reste sous la limite de temps,
  même couverture activée.

## [1.3.0] — 2026-10-16

La version « Étoiles » : les boulettes ont leur compteur, et Teams annonce bâtons et étoiles.

### Ajouté

- **Étoiles** : une étoile pour une boulette, souvent technique (un gros bug laissé en prod, un
  service oublié qui coûte cher). On choisit qui et on dit pourquoi, sans vote ; annulable pendant
  une minute, comme un bâton. Le classement affiche le nombre d’étoiles à côté du nom, une tuile
  « Dernières étoiles » montre les plus récentes, et la page d’un membre liste « Ses étoiles » (#56).
- **Annonces sur Teams** : « Pierre s’est pris un bâton sur Batonator ! » et « Olivier s’est pris une
  étoile ! », une minute après, une fois le délai d’annulation passé, avec un bouton vers la blague
  ou la page du membre. La blague et le pourquoi ne sont jamais postés (#50, #56).

### Modifié

- « Derniers bâtons » et « À noter » ne font plus qu’un : les bâtons que tu n’as pas encore notés
  portent l’échelle de 1 à 5 directement dans la liste, placée sous le roi du moment (#49).
- Les derniers bâtons commencent par l’auteur de la blague ; qui a mis le bâton passe en petit (#38).
- Thème **Shortways** refait d’après la charte et les rapports HTML Shortways, en clair et en
  sombre (#46).
- La page s’élargit à 1 120 px sur grand écran.

### Corrigé

- Connecté, l’en-tête passait à la ligne dans tous les thèmes, et la bascule clair / sombre était
  rognée en Arcade néon ; « Se déconnecter » devient une icône (#47, #48).

### Qualité

- Nouveaux tests : étoiles de bout en bout (donner, voir, annuler), propriétés du journal étendues
  aux étoiles, notifications Teams, en-tête connecté dans chaque thème.

> **Attention** : une fois une étoile donnée, une version antérieure à 1.3.0 ne sait plus relire le
> journal. Ne pas revenir en arrière en dessous de 1.3.0.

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

[1.15.0]: https://github.com/Irony42/Batonator/releases/tag/v1.15.0
[1.14.0]: https://github.com/Irony42/Batonator/releases/tag/v1.14.0
[1.13.0]: https://github.com/Irony42/Batonator/releases/tag/v1.13.0
[1.12.1]: https://github.com/Irony42/Batonator/releases/tag/v1.12.1
[1.12.0]: https://github.com/Irony42/Batonator/releases/tag/v1.12.0
[1.11.0]: https://github.com/Irony42/Batonator/releases/tag/v1.11.0
[1.10.0]: https://github.com/Irony42/Batonator/releases/tag/v1.10.0
[1.9.0]: https://github.com/Irony42/Batonator/releases/tag/v1.9.0
[1.8.0]: https://github.com/Irony42/Batonator/releases/tag/v1.8.0
[1.7.0]: https://github.com/Irony42/Batonator/releases/tag/v1.7.0
[1.6.2]: https://github.com/Irony42/Batonator/releases/tag/v1.6.2
[1.6.1]: https://github.com/Irony42/Batonator/releases/tag/v1.6.1
[1.6.0]: https://github.com/Irony42/Batonator/releases/tag/v1.6.0
[1.5.0]: https://github.com/Irony42/Batonator/releases/tag/v1.5.0
[1.4.1]: https://github.com/Irony42/Batonator/releases/tag/v1.4.1
[1.4.0]: https://github.com/Irony42/Batonator/releases/tag/v1.4.0
[1.3.1]: https://github.com/Irony42/Batonator/releases/tag/v1.3.1
[1.3.0]: https://github.com/Irony42/Batonator/releases/tag/v1.3.0
[1.2.0]: https://github.com/Irony42/Batonator/releases/tag/v1.2.0
[1.1.0]: https://github.com/Irony42/Batonator/releases/tag/v1.1.0
[1.0.0]: https://github.com/Irony42/Batonator/releases/tag/v1.0.0
