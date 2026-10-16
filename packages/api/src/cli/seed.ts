// Fills an empty database with a fictional team and five weeks of jokes, through the real
// commands (rules and limits apply). Refuses to touch a database that already has events.
import { randomUUID } from 'node:crypto';
import {
  giveBaton,
  giveStar,
  joinMember,
  rateJoke,
  type DomainEvent,
  type Rating,
} from '@batonator/domain';
import { loadConfig } from '../config.ts';
import { SqliteEventStore } from '../eventStore.ts';
import { BatonatorService } from '../service.ts';

const TEAM = ['Alex', 'Sam', 'Camille', 'Noé', 'Lou', 'Jo', 'Max', 'Eli'];
const JOKES = [
  'Une requête SQL entre dans un bar, s’approche de deux tables et demande : je peux vous joindre ?',
  'Il y a 10 sortes de personnes : celles qui comprennent le binaire et les autres.',
  'Je ne fais pas de bug, je fais des features surprises.',
  'Mon code marche, je ne sais pas pourquoi. Mon code ne marche pas, je ne sais pas pourquoi.',
  'Pourquoi les devs confondent Halloween et Noël ? Parce que Oct 31 = Dec 25.',
  'Le cloud, c’est juste l’ordinateur de quelqu’un d’autre.',
  'J’ai un problème, j’ai utilisé une regex. Maintenant j’en ai deux.',
  'Un octet entre dans un bar et commande un demi. Le barman : désolé, on ne sert pas les nibbles.',
  'C’est pas un bug, c’est une race condition. Enfin, c’en était une.',
  'Mon chat a marché sur le clavier, il a fait un meilleur commit que moi.',
  'Je suis en mode avion depuis lundi : je ne décolle pas.',
  'La daily, c’est comme le café : trop long, ça devient amer.',
  'Tu connais la blague du TCP ? Je te la renvoie si tu ne l’as pas eue.',
  'J’aurais bien fait une blague UDP, mais je ne suis pas sûr que tu la reçoives.',
  'Ce code est tellement legacy qu’il a connu le minitel.',
  'Mon IDE a planté, je vais le rempoter.',
  'Pourquoi le dev ne sort jamais ? Il a trop de dépendances.',
  'J’ai voulu faire une blague sur les promesses, mais elle est toujours pending.',
  'Docker ? C’est mon conteneur préféré, après la boîte à goûter.',
  'Pourquoi les développeurs n’aiment pas la nature ? Il y a trop de bugs.',
  'Mon code est comme un oignon : chaque couche me fait pleurer.',
  'Je ne suis pas paresseux, je suis en mode économie d’énergie.',
  'Le meilleur endroit pour cacher un bug ? La doc : personne ne la lit.',
  'Ma blague sur les threads, je la raconte… en même temps que toi.',
  'Il y a deux choses difficiles en informatique : nommer les choses, invalider le cache et les erreurs de un.',
  'J’ai demandé à mon ordinateur de me faire rire. Il a lancé Internet Explorer.',
  'Pourquoi le développeur est toujours fauché ? Il a tout dépensé en cache.',
  'Le serveur est tombé ? Il a dû glisser sur une flaque de RAM.',
  'Un CSV entre dans un bar. Il commande un demi ; point-virgule ; et repart.',
  'Je ne bois pas de café, je fais du Java en intraveineuse.',
  'Mon mot de passe, c’est « incorrect ». Quand je l’oublie, l’ordi me le rappelle.',
  'Pourquoi Git est un bon conseiller ? Il sait toujours revenir en arrière.',
  'Que crie un développeur qui se noie ? F1 ! F1 !',
  'La boisson préférée des développeurs front ? Le flex-presso.',
  'J’ai fait une blague sur les API REST. Elle était sans état d’âme.',
  'Pourquoi le développeur a quitté son job ? Il n’avait pas eu d’array-gnement de salaire.',
  'Git blame, c’est comme un miroir : ça finit toujours par te montrer.',
  'Je fais du TDD : Toujours Demain, Désolé.',
  'Il pleut des cordes ? Non, des strings.',
  'Ma relation avec le CSS : c’est compliqué, mais ça s’aligne.',
];

// Small deterministic generator, so the demo looks the same on every machine.
let seed = 42;
const random = () => {
  seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
  return seed / 2_147_483_648;
};
const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)]!;

// Jokes come from a shuffled deck: no repeat until every joke has been told once.
let deck: string[] = [];
const nextJoke = (): string => {
  if (deck.length === 0) {
    deck = [...JOKES];
    for (let i = deck.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [deck[i], deck[j]] = [deck[j]!, deck[i]!];
    }
  }
  return deck.pop()!;
};

const config = loadConfig();
const store = new SqliteEventStore(config.databasePath);
if (store.count() > 0) {
  console.error(
    `${config.databasePath} already has ${store.count()} events. Seed only runs on an empty database.`,
  );
  store.close();
  process.exit(1);
}

const DAY = 86_400_000;
const start = new Date();
let now = start.getTime() - 35 * DAY;
const service = new BatonatorService(store, { now: () => new Date(now) }, randomUUID);

const ids = TEAM.map((displayName) => {
  const result = service.execute((state, ctx) => joinMember(state, { displayName }, ctx));
  if (!result.ok) throw new Error(result.error.message);
  return (result.value[0] as Extract<DomainEvent, { type: 'MemberJoined' }>).data.memberId;
});

let jokes = 0;
let ratings = 0;
for (let day = 0; day <= 35; day += 1) {
  // Working hours: 07:00–17:00 UTC (9 h–19 h in Paris), never in the future.
  const morning = Math.floor((start.getTime() - (35 - day) * DAY) / DAY) * DAY + 7 * 3_600_000;
  const todays = Math.floor(random() * 3);
  for (let i = 0; i < todays; i += 1) {
    now = Math.min(start.getTime(), morning + Math.floor(random() * 10 * 3_600_000));
    const giver = pick(ids);
    const target = random() < 0.08 ? giver : pick(ids.filter((id) => id !== giver));
    const given = service.execute((state, ctx) =>
      giveBaton(state, giver, { targetId: target, quote: nextJoke() }, ctx),
    );
    if (!given.ok) continue;
    jokes += 1;
    const batonId = (given.value[0] as Extract<DomainEvent, { type: 'BatonGiven' }>).data.batonId;
    const pourritude = 1 + Math.floor(random() * 5);
    for (const rater of ids) {
      if (rater === giver || rater === target || random() < 0.3) continue;
      const value = Math.min(5, Math.max(1, pourritude + Math.round(random() * 2 - 1))) as Rating;
      if (service.execute((state, ctx) => rateJoke(state, rater, batonId, value, ctx)).ok)
        ratings += 1;
    }
  }
}

// A few stars (#56): blunders, not jokes.
const BLUNDERS = [
  'Laissé le cluster de test tourner tout le week-end',
  'Mis en prod un vendredi à 17 h 58',
  'Supprimé la mauvaise branche',
  'Oublié le WHERE dans un UPDATE',
];
let stars = 0;
for (const [i, reason] of BLUNDERS.entries()) {
  now = start.getTime() - (BLUNDERS.length - i) * 3 * DAY;
  const giver = pick(ids);
  const target = pick(ids.filter((id) => id !== giver));
  if (service.execute((state, ctx) => giveStar(state, giver, { targetId: target, reason }, ctx)).ok)
    stars += 1;
}

store.close();
console.log(
  `Seeded ${TEAM.length} members, ${jokes} bâtons, ${ratings} ratings, ${stars} stars into ${config.databasePath}`,
);
