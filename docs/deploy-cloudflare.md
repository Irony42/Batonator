# Déployer Batonator sur Cloudflare

Batonator tourne sur un **Worker** Cloudflare devant un **Durable Object** qui garde le journal
des bâtons dans sa propre base SQLite. **Cloudflare Access** réserve l'accès à l'équipe. Tout est
gratuit pour une équipe de moins de 50 personnes.

Le code et la CI sont prêts. Les étapes ci-dessous créent les comptes, les accès et les secrets :
elles se font à la main, une fois, par un administrateur. **Aucun secret ne va dans le dépôt** :
ils vont dans les secrets GitHub et dans un gestionnaire de mots de passe.

## 1. Compte Cloudflare et connexion

1. Créer un compte Cloudflare **au nom de l'entreprise**, avec deux administrateurs.
2. Ouvrir **Zero Trust** et choisir le plan **Free** (moins de 50 utilisateurs). Choisir un nom
   d'équipe, par exemple `shortways` : l'écran de connexion sera `shortways.cloudflareaccess.com`.
3. **Zero Trust → Intégrations → Fournisseurs d'identité → Ajouter → One-time PIN** : connexion
   par code reçu par email. Faire autoriser l'expéditeur `noreply@notify.cloudflare.com` par la
   messagerie de l'entreprise.
4. Plus tard, si l'IT est d'accord : ajouter **Microsoft Entra ID** comme second fournisseur, pour
   une connexion transparente avec le compte Microsoft 365. Rien à changer dans le code.

## 2. Déploiement automatique par la CI

0. **Sous-domaine `workers.dev`**, une fois par compte : _Compute (Workers) → Workers & Pages_,
   panneau de droite « Subdomain » → **Set up**, par exemple `shortways`. L'appli sera sur
   `https://batonator.shortways.workers.dev`. Sans lui, le déploiement échoue avec « You need to
   register a workers.dev subdomain ». Le lien affiché dans le log contient `***` à la place de
   l'Account ID : remplace-le par le tien.

1. **Jeton API Cloudflare** : _My Profile → API Tokens → Create Token → modèle « Edit Cloudflare
   Workers »_, limité au compte de l'entreprise. Noter aussi l'**Account ID** (page d'accueil du
   compte).
2. **Secrets GitHub** (la commande demande la valeur, qui ne reste pas dans l'historique) :

   ```bash
   gh secret set CLOUDFLARE_API_TOKEN -R Irony42/Batonator
   ```

   ```bash
   gh secret set CLOUDFLARE_ACCOUNT_ID -R Irony42/Batonator
   ```

3. **Activer le déploiement** :

   ```bash
   gh variable set CLOUDFLARE_DEPLOY -R Irony42/Batonator --body true
   ```

4. Le job **Deploy to Cloudflare** de la CI tourne alors à chaque push sur `main` et à chaque
   lancement manuel sur `main`, après tous les tests. Jamais lors de l'exécution de nuit.
   Premier déploiement :

   ```bash
   gh workflow run CI -R Irony42/Batonator --ref main
   ```

   L'appli répond ensuite sur `https://batonator.<sous-domaine>.workers.dev`.

## 3. Fermer l'accès (à faire juste après le premier déploiement)

1. **Workers & Pages → batonator → Access → Protect this Worker behind Access → All traffic**.
2. Règle d'accès (**policy**) :
   - **Include → Emails** : la liste des emails de l'équipe. C'est recommandé : un domaine
     ouvrirait l'appli à toute l'entreprise.
   - Ou **Include → Emails ending in** `@shortways.com` pour toute l'entreprise.
   - Durée de session : 30 jours (on peut réduire).
3. **Donner au Worker de quoi vérifier Access** (ce ne sont pas des secrets) :
   - le **domaine d'équipe** : _Zero Trust → Settings → Team name and domain_, par exemple
     `shortways-batonator.cloudflareaccess.com` ;
   - l'**AUD** de l'application : _Zero Trust → Access → Applications → batonator → Overview →
     Application Audience (AUD) Tag_.

   ```bash
   gh variable set ACCESS_TEAM_DOMAIN -R Irony42/Batonator --body "shortways-batonator.cloudflareaccess.com"
   ```

   ```bash
   gh variable set ACCESS_AUD -R Irony42/Batonator --body "<AUD tag>"
   ```

   Puis redéployer (`gh workflow run CI -R Irony42/Batonator --ref main`). Sans ces deux valeurs,
   la page affiche « Accès réservé à l'équipe » même après la connexion, si Access a été configuré
   comme application Zero Trust plutôt que depuis l'onglet Access du Worker.

4. Vérifier, en navigation privée :
   - la page affiche l'écran de connexion Cloudflare ;
   - `https://batonator.<sous-domaine>.workers.dev/api/health` ne répond pas sans connexion.

Sans Access, le Worker refuse déjà toute requête API (403). La page, elle, ne contient aucune
donnée.

Arrivée d'un collègue : ajouter son email à la règle. Départ : le retirer. Il perd l'accès à la
fin de sa session.

## 4. Reprendre les données de la version locale (une seule fois)

1. Sur la machine qui fait tourner la version locale :

   ```bash
   npm run backup
   ```

   Ou, avec Docker : `docker compose exec app npm run backup -w @batonator/api`. On obtient
   `backups/batonator-<date>.ndjson`.

2. Créer un **jeton de service** Access (étape 5.1), puis importer :

   ```bash
   curl -fsS -X POST "https://batonator.<sous-domaine>.workers.dev/api/admin/import" -H "CF-Access-Client-Id: <id>" -H "CF-Access-Client-Secret: <secret>" -H "content-type: application/x-ndjson" --data-binary @backups/batonator-<date>.ndjson
   ```

   L'import vérifie tout le journal avant d'écrire, et il est **refusé dès que le tableau contient
   un événement** : il ne peut pas écraser l'historique.

3. Chacun se connecte et clique sur **« C'est moi »** devant son nom : son compte est relié à son
   historique.

## 5. Sauvegarde nocturne hors de Cloudflare

Chaque nuit, la CI exporte le journal, vérifie qu'il se rejoue et qu'il n'a pas rétréci, le
chiffre, et le range dans la release `backups` d'un **dépôt privé séparé** : le code peut être
public, pas les sauvegardes, même chiffrées. On garde 35 jours, plus le 1er de chaque mois.

1. **Jeton de service** : _Zero Trust → Access → Service credentials → Service tokens → Create_ :
   `batonator-backup`. Dans la règle d'accès de l'appli, ajouter une règle **Service Auth** qui
   inclut ce jeton.
2. **Clé de chiffrement**, sur une machine sûre :

   ```bash
   age-keygen -o batonator-backup.key
   ```

   - La **clé privée** (`batonator-backup.key`) va dans le gestionnaire de mots de passe de
     l'équipe, chez au moins deux personnes. **Jamais dans le dépôt.**
   - La **clé publique** (ligne `public key: age1…`) n'est pas secrète.

3. **Dépôt privé des sauvegardes** (avec un README : une release a besoin d'un premier commit) :

   ```bash
   gh repo create Irony42/batonator-backups --private --add-readme
   ```

   Puis un jeton GitHub **fine-grained** (_Settings → Developer settings → Fine-grained tokens_),
   limité à ce seul dépôt, avec la permission **Contents : Read and write**. Noter sa date
   d'expiration : passé ce jour, la sauvegarde échoue.

4. **Secrets et variables GitHub** :

   ```bash
   gh secret set BACKUP_REPO_TOKEN -R Irony42/Batonator
   ```

   ```bash
   gh variable set BACKUP_REPO -R Irony42/Batonator --body "Irony42/batonator-backups"
   ```

   ```bash
   gh secret set ACCESS_CLIENT_ID -R Irony42/Batonator
   ```

   ```bash
   gh secret set ACCESS_CLIENT_SECRET -R Irony42/Batonator
   ```

   ```bash
   gh variable set BACKUP_AGE_RECIPIENT -R Irony42/Batonator --body "age1…"
   ```

   ```bash
   gh variable set BATONATOR_URL -R Irony42/Batonator --body "https://batonator.<sous-domaine>.workers.dev"
   ```

5. Lancer une première fois à la main : _Actions → Backup → Run workflow_. GitHub prévient par
   email en cas d'échec.

Si ce dépôt est public, GitHub **désactive les workflows planifiés après 60 jours sans activité**.
Réactiver la sauvegarde dans _Actions → Backup → Enable workflow_.

Les **photos de profil ne sont pas sauvegardées** (ADR 0007) : seul le journal l'est. Après une
restauration, chacun retrouve ses initiales et remet sa photo depuis sa page.

## 6. Restaurer

**Vérifier une sauvegarde** (à faire de temps en temps) :

```bash
age -d -i batonator-backup.key batonator-2026-10-13.ndjson.age > events.ndjson
```

```bash
node scripts/verify-backup.ts events.ndjson
```

```bash
npm run restore -- events.ndjson --to data/exercice.sqlite
```

**Restaurer la prod** sans rien effacer :

1. Dans `packages/worker/wrangler.jsonc`, changer `BOARD_NAME`, par exemple `shortways-2026-10-13`.
   Merger la PR : la CI déploie un **tableau neuf et vide**. L'ancien reste intact : on peut y
   revenir en remettant l'ancien nom.
2. Importer la sauvegarde déchiffrée avec la commande de l'étape 4.2. Les liens entre comptes et
   membres font partie du journal : personne n'a à refaire « C'est moi ».

**À venir** : Cloudflare garde aussi 30 jours d'historique de chaque Durable Object
(restauration à un instant donné). L'appli n'a pas encore de bouton pour l'utiliser : cette
fonction ne se teste pas en local.

## 7. Annoncer les bâtons sur Teams (facultatif)

Quand quelqu'un se prend un bâton, Batonator peut poster dans un canal Teams :
« Pierre s'est pris un bâton sur Batonator ! Viens vite découvrir sa blague, et pense à la
noter ! », avec un bouton vers la blague. La blague elle-même n'est jamais postée. Le message part
une minute après le bâton, une fois le délai d'annulation passé : un bâton annulé n'est jamais
annoncé. Si Teams ne répond pas, le message est perdu, le bâton ne l'est pas. Une étoile est
annoncée de la même façon : « Olivier s'est pris une étoile ! », avec un bouton vers sa page, sans
le pourquoi.

Chaque 2 janvier à 9 h (heure de Paris), le même canal reçoit aussi une carte « 🥂 Bonne année
2027, Shortways ! » (l'année du jour), avec un bouton vers le thème de janvier. C'est le seul
_cron_ du Worker (`triggers` dans `packages/worker/wrangler.jsonc`, en UTC).

Sans le secret ci-dessous, rien n'est envoyé.

1. **Créer le workflow dans Teams** (les « connecteurs » Incoming Webhook sont retirés par
   Microsoft, c'est l'application Workflows qui les remplace) :
   - dans le canal, menu **⋯** → **Workflows** ;
   - choisir le modèle **« Publier dans un canal lorsqu'une requête webhook est reçue »** ;
   - lui donner un nom (par exemple « Batonator »), vérifier l'équipe et le canal, **Ajouter un
     workflow** ;
   - copier l'URL affichée à la fin. Elle donne le droit de poster dans le canal : c'est un
     secret, ne la colle ni dans le dépôt, ni dans un ticket, ni dans une conversation.

2. **La donner au Worker** comme secret Cloudflare. Deux possibilités :
   - tableau de bord : _Workers & Pages → batonator → Settings → Variables and Secrets → Add_,
     type **Secret**, nom `TEAMS_WEBHOOK_URL`, valeur : l'URL, puis **Deploy** ;
   - ou en ligne de commande, connecté comme en section 1 (la commande demande la valeur) :

     ```bash
     npx wrangler secret put TEAMS_WEBHOOK_URL -c packages/worker/wrangler.jsonc
     ```

   Le secret reste en place d'un déploiement à l'autre.

3. **Tester** : mettre un bâton, attendre une minute. Le message arrive au nom du compte qui a
   créé le workflow. En cas de souci, les erreurs (`Teams answered …`, `Teams unreachable`) sont
   dans les logs du Worker (_batonator → Observability_).

Pour arrêter : supprimer le secret (ou désactiver le workflow dans Teams). L'adresse des liens
vient de `APP_URL` dans `packages/worker/wrangler.jsonc`.

## Coûts et limites (plan gratuit)

| Élément                           | Gratuit                  | Au-delà                                 |
| --------------------------------- | ------------------------ | --------------------------------------- |
| Requêtes Worker et Durable Object | 100 000 par jour         | erreur, jamais de facture               |
| Lignes écrites                    | 100 000 par jour         | erreur, jamais de facture               |
| Stockage                          | 5 Go                     | erreur, jamais de facture               |
| Cloudflare Access                 | moins de 50 utilisateurs | environ 7 $ par utilisateur et par mois |

## Sécurité, en résumé

- Aucun secret dans le dépôt. `.dev.vars` et `.wrangler/` sont ignorés par git.
- Le Worker refuse toute requête API qui n'est pas passée par Access, et remplace les en-têtes
  d'identité envoyés par le navigateur.
- Le jeton de service sert à la sauvegarde et à l'import. En cas de fuite : le révoquer dans
  Zero Trust, en créer un autre, et mettre à jour les secrets GitHub.
- Les sauvegardes sont dans un dépôt privé à part. Le workflow refuse d'écrire dans un dépôt qui
  n'est pas privé.
- L'URL du workflow Teams (`TEAMS_WEBHOOK_URL`) permet de poster dans le canal. En cas de fuite :
  supprimer le workflow dans Teams, en créer un autre, et remplacer le secret.
