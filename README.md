<div align="center">

# Batonator

**Le tableau des blagues pourries de l’équipe.**

Quelqu’un fait une blague pourrie ? On lui met un bâton. Même à distance.

[![CI](https://github.com/Irony42/batonator/actions/workflows/ci.yml/badge.svg)](https://github.com/Irony42/batonator/actions/workflows/ci.yml)

<img src="docs/screenshots/tableau.png" alt="Le tableau : une rangée de bâtons par personne, groupés par cinq" width="820">

</div>

## Le principe

Dans l’équipe, chaque blague pourrie vaut un **bâton** sur le tableau blanc, tracé par groupes de
cinq, le cinquième barrant les quatre autres. Batonator remplace le tableau du bureau :

- **on met un bâton** à l’auteur de la blague, avec la citation exacte, le contexte et les témoins.
  On a 60 secondes pour se raviser ;
- **l’équipe note la blague** sur l’**Indice de Pourritude**, de 1 (« Ça passe… presque drôle »)
  à 5 (« Légendaire, à encadrer ») ;
- les pires blagues entrent au **Top 10**, et chacun reçoit son **Rewind** à la fin du mois.

Une seule règle : **on rit des blagues, pas des personnes.**

## En images

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/notation.png" alt="Noter une blague sur l’Indice de Pourritude"><br><sub><b>Noter une blague.</b> Chaque note dit ce qu’elle veut dire. La moyenne s’affiche après ton vote, pour ne pas suivre le groupe.</sub></td>
    <td width="50%"><img src="docs/screenshots/top10.png" alt="Top 10 des blagues les plus pourries"><br><sub><b>Top 10.</b> Classement par moyenne pondérée : une blague à un seul vote de 5 ne passe pas devant tout le monde. Par semaine, mois, année ou depuis le début.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/rewind.png" alt="Rewind : la blague signature du mois"><br><sub><b>Rewind mensuel et annuel.</b> Ton compteur, ta blague signature, ton duo, ta plus longue série, ton archétype et le podium, en diapositives.</sub></td>
    <td><img src="docs/screenshots/stats.png" alt="Stats : calendrier des blagues et graphiques par jour et par heure"><br><sub><b>Stats.</b> Le calendrier de l’année façon GitHub, et les jours et heures où tombent les blagues pourries.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/profil.png" alt="Page d’une personne : ses bâtons, son calendrier et ses blagues"><br><sub><b>Les blagues d’une personne.</b> Ses compteurs, son calendrier et toutes ses blagues, avec ta note.</sub></td>
    <td align="center"><img src="docs/screenshots/mobile-sombre.png" alt="Version mobile en thème sombre" width="260"><br><sub><b>Mobile et thème sombre.</b> Le tableau blanc devient un tableau noir à la craie.</sub></td>
  </tr>
</table>

<sub>Captures faites sur des données de démonstration fictives (`npm run screenshots`).</sub>

## Fonctionnalités

|                        |                                                                                                                  |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 🖍️ **Mettre un bâton** | Citation, contexte, date (jusqu’à 7 jours en arrière), témoins. Annulation possible pendant 60 s.                |
| 🧾 **Noter**           | Indice de Pourritude de 1 à 5, une note par personne, modifiable 30 jours. L’auteur et le donneur ne votent pas. |
| 🏆 **Top 10**          | Moyenne bayésienne, au moins 4 votes, par période.                                                               |
| 🔁 **Rewind**          | Récap du mois (court) et de l’année (complet). Bandeau sur le tableau la première semaine du mois.               |
| 📅 **Calendrier**      | Un carré par jour sur un an, plus longue série de jours consécutifs.                                             |
| 📊 **Stats**           | Par jour de la semaine et par heure, pour l’équipe ou une personne.                                              |
| 👤 **Page de chacun**  | Compteurs, calendrier, liste de ses blagues.                                                                     |
| 📤 **Export CSV**      | Tous les bâtons, prêts pour Excel (UTF-8, `;`, virgule décimale).                                                |
| 🛡️ **Garde-fous**      | 5 bâtons par jour et par personne, 2 par jour sur une même cible, 3 reçus par jour au maximum.                   |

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

  La restauration refuse d’écraser une base existante.

## Qualité

```bash
npm run verify     # tout, en local (e2e sur Chromium)
npm run e2e:all    # e2e sur tous les navigateurs
```

La CI GitHub Actions tourne à chaque PR, à chaque push sur `main` et chaque nuit, en jobs
parallèles :

| Job                   | Contenu                                                                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Format, lint, types   | Prettier, ESLint, TypeScript                                                                                                                |
| Unit tests            | Domaine (couverture ≥ 95 %, tests de propriétés) et composants web                                                                          |
| API integration tests | Routes, persistance, triggers, sur une vraie base SQLite                                                                                    |
| E2E × 5               | Chromium, Firefox et WebKit (Safari), sur ordinateur et mobile (Pixel 7, iPhone 14), avec contrôle d’accessibilité en thème clair et sombre |
| Docker image          | Construction de l’image et test du conteneur, redémarrage compris                                                                           |

En cas d’échec, le rapport Playwright (traces, captures) est joint à l’exécution.

## Sous le capot

```
packages/domain   règles du jeu en TypeScript pur : événements, commandes, projections, Rewind
packages/api      serveur Hono sur Node 24, SQLite (node:sqlite), sauvegarde / restauration
packages/web      React 19 + Vite + TanStack Query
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
- **Cloudflare Access** réserve l'accès à l'équipe (code par email, SSO Microsoft possible).

Le déploiement passe par la CI, et une **sauvegarde chiffrée part chaque nuit hors de Cloudflare**.

Mise en route pas à pas : [docs/deploy-cloudflare.md](docs/deploy-cloudflare.md).

La version Docker reste disponible pour un usage local (pas d’authentification, port ouvert sur
la machine uniquement).
