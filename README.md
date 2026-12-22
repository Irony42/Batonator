<div align="center">

# Batonator

**Le tableau des blagues pourries de l’équipe.**

Quelqu’un sort une blague pourrie ? On lui met un bâton. Même en télétravail.
L’équipe note, le Top 10 se remplit, et à la fin du mois chacun reçoit son Rewind.

[![CI](https://github.com/Irony42/batonator/actions/workflows/ci.yml/badge.svg)](https://github.com/Irony42/batonator/actions/workflows/ci.yml)

<img src="docs/screenshots/theme-stickers.png" alt="L’accueil de Batonator en thème Album de stickers : le roi de la blague pourrie, le classement, la série en cours" width="820">

</div>

## Le principe

Au bureau, chaque blague pourrie valait un **bâton** sur le tableau blanc, par paquets de cinq, le
cinquième barrant les quatre autres. Batonator garde le rituel et l’emmène partout :

- **on met un bâton** à l’auteur, avec la blague mot pour mot. Deux gestes depuis l’accueil, et
  60 secondes pour se raviser ;
- **l’équipe note** la blague, de 1 (« Nulle à pleurer ») à 5 (« Drôle, en vrai »). La moyenne
  reste cachée tant qu’on n’a pas voté ;
- les pires blagues montent au **Top 10 des plus pourries**, les meilleures au **Top 10 des
  meilleures**, le cinquième bâton déclenche un **« Paquet complet ! »**,
  et chaque mois se termine par un **Rewind** en diapos.

Une seule règle : **on rit des blagues, pas des personnes.**

## Sept thèmes, un seul tableau

Chacun choisit son thème en bas de page, en clair ou en sombre. Les écrans restent les mêmes ; ce
qui change, ce sont les couleurs, les polices, le décor… et le vocabulaire.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/theme-arcade.png" alt="Thème Arcade néon"><br><sub><b>Arcade néon.</b> Le roi du moment en HIGH SCORE, la série en Combo, et un « STAGE CLEAR » au cinquième bâton. Un vaisseau défend la page contre les envahisseurs.</sub></td>
    <td width="50%"><img src="docs/screenshots/theme-brutal.png" alt="Thème Néo-brutal"><br><sub><b>Néo-brutal.</b> Bordures épaisses, ombres dures, couleurs qui se disputent. Impossible de rater un bâton, ni les formes qui se cognent dans les marges.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/theme-stickers.png" alt="Thème Album de stickers"><br><sub><b>Album de stickers.</b> La porte du frigo de l’équipe : autocollants, ruban adhésif et tampon « POURRI ». Il s’ouvre en déchirant une pochette.</sub></td>
    <td><img src="docs/screenshots/theme-tableau.png" alt="Thème Tableau"><br><sub><b>Tableau.</b> Le tableau blanc d’origine, feutres, aimants et gribouillis dans les marges. Ardoise et craie la nuit.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/theme-saison-printemps.png" alt="Thème Saison au printemps"></td>
    <td><img src="docs/screenshots/theme-saison-ete.png" alt="Thème Saison en été, la nuit"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/theme-saison-automne.png" alt="Thème Saison en automne"></td>
    <td><img src="docs/screenshots/theme-saison-hiver.png" alt="Thème Saison en hiver, la nuit"></td>
  </tr>
  <tr>
    <td colspan="2"><sub><b>Saison.</b> Une même vallée peinte, quatre saisons, le jour et la nuit : elle change toute seule. Cerisiers, lucioles, feuilles mortes ou aurore boréale, et des bâtons en fleurs, en glaces à l’eau, en brindilles ou en bâtons de ski. Pour voir les autres saisons : <code>?apercu=printemps</code>, <code>ete</code>, <code>automne</code> ou <code>hiver</code>.</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/theme-pullmoche.png" alt="Thème Pull moche"><br><sub><b>Pull moche, en décembre seulement.</b> Le pull de Noël du bureau : il se tricote à l’ouverture puis se détricote sur la page. Décorations de feutrine qui se balancent, bonhomme de neige en pull, neige, bâtons en sucres d’orge, « Hotte pleine ! » au cinquième bâton.</sub></td>
  </tr>
</table>

Tout le mois de janvier s’ajoute **Nouvel an** : à la première visite de l’année, un compte à
rebours et un feu d’artifice, puis chacun choisit entre « Minuit doré » (sombre : ciel étoilé, or,
bâtons en cierges magiques) et « Champagne » (clair : nacre et bulles), ou garde son thème. Il
disparaît le 1er février et chacun retrouve le sien. Pour le voir avant : `?apercu=nouvel-an`.

Il y a aussi **Shortways**, aux couleurs de la charte de l’entreprise : le réseau du logo vit
derrière le tableau et ses signaux prennent le plus court chemin vers les tuiles. Ajouter un thème, c’est un
dossier : du CSS, un petit dictionnaire de mots et sa carte de Rewind (voir `packages/web/AGENTS.md`).

## En images

<table>
  <tr>
    <td width="34%" align="center"><img src="docs/screenshots/mettre-un-baton.png" alt="Mettre un bâton depuis un téléphone" width="260"><br><sub><b>Mettre un bâton.</b> On choisit qui, on écrit la blague, c’est fait. Le reste (contexte, date, témoins) attend sous « Plus de détails ».</sub></td>
    <td width="66%"><img src="docs/screenshots/paquet-complet.png" alt="Le moment « Paquet complet ! »"><br><sub><b>« Paquet complet ! »</b> Au cinquième bâton (et au dixième, et au quinzième…), on le fête. Sobrement.</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/notation.png" alt="Noter une blague de 1 à 5"><br><sub><b>Noter.</b> Chaque note dit ce qu’elle veut dire. Les blagues qui attendent ton vote sont aussi notables directement depuis l’accueil, dans « À noter ».</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/top10.png" alt="Top 10 avec podium"><br><sub><b>Top 10.</b> Les plus pourries ou les meilleures, avec un podium. Moyenne pondérée : une blague à un seul vote ne double pas tout le monde. Par semaine, mois, année ou depuis le début.</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/rewind.png" alt="Rewind : la blague signature du mois"><br><sub><b>Rewind.</b> Ton compteur, ta blague signature, ton duo, ta plus longue série et le podium, en diapositives. Au mois et à l’année.</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/screenshots/stats.png" alt="Stats : calendrier et graphiques"><br><sub><b>Stats.</b> Le calendrier façon GitHub et les jours et heures où tombent les blagues. Le vendredi 16 h ne pardonne pas.</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/mobile-arcade.png" alt="Arcade néon sur téléphone" width="260"><br><sub><b>Pensé pour le téléphone.</b> En-tête sur une ligne, bouton « Mettre un bâton » toujours sous le pouce.</sub></td>
    <td align="center"><img src="docs/screenshots/mobile-stickers.png" alt="Album de stickers la nuit sur téléphone" width="260"><br><sub><b>Clair ou sombre</b>, au choix ou selon le système, dans chaque thème.</sub></td>
  </tr>
</table>

<sub>Captures faites sur des données de démonstration fictives (`npm run screenshots`).</sub>

## Fonctionnalités

|                            |                                                                                                                                     |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 🖍️ **Mettre un bâton**     | Depuis le « + » de chaque collègue ou le gros bouton. Citation, contexte, date (7 jours en arrière), témoins. Annulable 60 s.       |
| 🧾 **Noter**               | De 1 (la plus nulle) à 5 (la meilleure), une note par personne, modifiable 30 jours. L’auteur ne vote pas.                          |
| 📥 **À noter**             | Les dernières blagues qui attendent ton vote, sur l’accueil, en un geste.                                                           |
| 👑 **Le roi du moment**    | Le leader en grand, ses bâtons et sa progression vers le prochain paquet de cinq.                                                   |
| 🎉 **Paquet complet !**    | Une célébration à chaque cinquième bâton, habillée par le thème.                                                                    |
| 🔥 **Série en cours**      | Combien de jours de suite l’équipe a trouvé une blague à épingler, et le record.                                                    |
| 🏆 **Top 10**              | Les plus pourries et les meilleures : podium, moyenne bayésienne, au moins 4 votes, par période.                                    |
| 🔁 **Rewind**              | Récap du mois (court) et de l’année (complet).                                                                                      |
| 📊 **Stats et calendrier** | Un carré par jour, par jour de la semaine et par heure, pour l’équipe ou une personne.                                              |
| 🎨 **Thèmes**              | Tableau, Arcade néon, Néo-brutal, Album de stickers, Saison, Pull moche (en décembre), Shortways. Chacun en clair et en sombre.     |
| 📤 **Export CSV**          | Tous les bâtons, prêts pour Excel (UTF-8, `;`, virgule décimale).                                                                   |
| 🛡️ **Garde-fous**          | 5 bâtons donnés par jour, 2 sur une même personne, 3 reçus au maximum. On rit, on n’accable pas.                                    |
| ♿ **Accessible**          | Navigable au clavier, lisible au lecteur d’écran, contraste vérifié dans chaque thème, animations coupées si le système le demande. |

## Démarrer

### Avec Docker (recommandé)

```bash
docker compose up -d --build
```

Puis ouvrir <http://localhost:8080>. Au premier passage, chacun choisit son nom (« Qui es-tu ? »).

> **Le compte est dans le volume Docker `batonator-data`.** `docker compose down` le garde,
> **`docker compose down -v` l’efface.**

Sous Windows, si Docker est installé dans WSL, lancer la commande depuis WSL
(`cd /mnt/c/src/batonator`).

### En développement

Prérequis : Node.js 24 ou plus.

```bash
npm install
npm run seed   # remplit une base vide avec une équipe fictive (facultatif)
npm run dev    # API sur :8787, interface sur http://localhost:5173
```

## Ne jamais perdre le compte

C’est la seule promesse de Batonator, et l’architecture est construite autour :

- **Journal d’événements en ajout seul.** Chaque action (bâton, annulation, note) est un événement
  ajouté au journal. La base refuse toute modification ou suppression d’un événement.
- **Tout se recalcule.** Compteurs, notes, classements, Rewind : tout est déduit du journal.
  Des tests vérifient sur des milliers d’historiques aléatoires que le recalcul retombe toujours
  sur le même compte.
- **Sauvegardes vérifiées.**

  ```bash
  npm run backup                                      # copie SQLite + export NDJSON, contrôlés
  docker compose exec app npm run backup -w @batonator/api   # idem dans Docker → ./backups
  npm run restore -- backups/<fichier>.ndjson --to data/restaure.sqlite
  ```

  La restauration refuse d’écraser une base existante. En ligne, une sauvegarde chiffrée part
  chaque nuit hors de l’hébergeur.

## Qualité

```bash
npm run verify     # tout, en local (e2e sur Chromium)
npm run e2e:all    # e2e sur tous les navigateurs
```

La CI GitHub Actions tourne à chaque PR, à chaque push sur `main` et chaque lundi, en jobs
parallèles. Pour économiser les minutes Actions, une PR ne lance l’e2e que sur Chromium (ordinateur
et mobile) et l’image Docker que si elle la concerne ; `main` et le passage du lundi lancent tout :

| Job                   | Contenu                                                                                                                                              |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Format, lint, types   | Prettier, ESLint, TypeScript                                                                                                                         |
| Unit tests            | Domaine (couverture ≥ 95 %, tests de propriétés) et composants web                                                                                   |
| API integration tests | Routes, persistance, triggers, sur une vraie base SQLite                                                                                             |
| E2E × 5               | Chromium, Firefox et WebKit (Safari), sur ordinateur et mobile, avec contrôle d’accessibilité et de contraste **pour chaque thème, clair et sombre** |
| Cloudflare Worker     | Tests du Worker et démarrage sur le vrai runtime                                                                                                     |
| Docker image          | Construction de l’image et test du conteneur, redémarrage compris                                                                                    |

En cas d’échec, le rapport Playwright (traces, captures) est joint à l’exécution.

## Sous le capot

```
packages/domain   règles du jeu en TypeScript pur : événements, commandes, projections, Rewind
packages/api      serveur Hono sur Node 24, SQLite (node:sqlite), sauvegarde / restauration
packages/web      React 19 + Vite + TanStack Query, thèmes dans src/themes/
packages/worker   Cloudflare Worker + Durable Object, derrière Cloudflare Access
e2e/              tests Playwright
docs/adr/         décisions d’architecture et leurs raisons
```

Le projet est pensé pour être développé avec des agents de code : `AGENTS.md` (règles à ne jamais
enfreindre, commandes, carte du dépôt), `CLAUDE.md`, des skills (`add-event`, `add-feature`,
`backup-restore`) et des sous-agents (`test-writer`, `durability-reviewer`) dans `.claude/`.

## Hébergement

En ligne, Batonator tourne sur **Cloudflare**, gratuitement pour une équipe de moins de 50 personnes :

- un **Worker** sert la page ;
- un **Durable Object** garde le journal des bâtons dans sa base SQLite ;
- **Cloudflare Access** réserve l’accès à l’équipe (code par email, SSO Microsoft possible).

Le déploiement passe par la CI, et une **sauvegarde chiffrée part chaque nuit hors de Cloudflare**.

Mise en route pas à pas : [docs/deploy-cloudflare.md](docs/deploy-cloudflare.md).

La version Docker reste disponible pour un usage local (pas d’authentification, port ouvert sur
la machine uniquement).
