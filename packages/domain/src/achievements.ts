import type { MemberId } from './events.ts';
import { longestStreak } from './calendar.ts';
import { memberView, type MemberView } from './members.ts';
import { bayesianScore, ratingSummary } from './ratings.ts';
import { DAY, RULES, utcDay } from './rules.ts';
import type { Baton, State } from './state.ts';
import { localTime, weekdayOf } from './time.ts';

// Badges for the most dedicated jokers. They are never recorded: like the ranking, they are
// computed from the log, so everyone gets what they already earned the day a badge appears, and a
// bâton taken back takes back what it gave. Only the showcase is a choice (ShowcaseChanged).

export type AchievementFamily =
  | 'recidive'
  | 'notes'
  | 'jury'
  | 'greffe'
  | 'aveux'
  | 'etoiles'
  | 'calendrier'
  | 'citations'
  | 'collection';

export const ACHIEVEMENT_FAMILIES: Record<AchievementFamily, string> = {
  recidive: 'Récidive',
  notes: 'Les notes reçues',
  jury: 'Le jury',
  greffe: 'Le greffe',
  aveux: 'Mea culpa',
  etoiles: 'Étoiles',
  calendrier: 'Calendrier',
  citations: 'La blague elle-même',
  collection: 'Collection',
};

/** Tier names of a badge with levels, unless it has its own. */
export const TIER_NAMES = ['Carton', 'Plastique', 'Fer-blanc', 'Plaqué or', 'Or massif'] as const;

/** Thresholds of the badges, in one place. */
export const ACHIEVEMENT_RULES = {
  /** A joke's average needs this many votes to count, like the Top 10. */
  minVotes: RULES.minVotesForRanking,
  /** « À encadrer »: average at or below this. */
  dreadfulAverage: 1.5,
  /** « Panthéon », « Haïku »: average at or below this. */
  rottenAverage: 2,
  /** « Drôle, en vrai »: average at or above this. */
  funnyAverage: 4.5,
  /** « Juge implacable » and « Cœur d'artichaut »: ratings given, and their average. */
  judgeMinRatings: 20,
  judgeHarshAverage: 2,
  judgeSoftAverage: 4,
  /** « Gâchette facile »: rated this soon after the bâton. */
  quickRatingMs: 2 * 60_000,
  /** « Archéologue »: rated on the last day of the vote. */
  lateRatingMs: RULES.ratingWindowMs - DAY,
  /** « Le Retour »: a bâton after this many days without one. */
  comebackDays: 30,
  /** « Haïku »: shorter than this many characters. */
  haikuMaxLength: 40,
  /** « Lundi matin », « Bâton préventif », « Dernier métro », « Mise en prod du vendredi »: hours. */
  mondayBeforeHour: 10,
  confessionBeforeHour: 9,
  lateAfterHour: 19,
  fridayStarAfterHour: 16,
  /** Most badges pinned in the showcase. */
  showcaseMax: 3,
} as const;

/** What a member did, as far as badges go. Computed once per member from the state. */
interface Facts {
  received: number;
  /** Sum of the ratings given, for the judges' average. */
  ratingSum: number;
  mostInADay: number;
  streak: number;
  comeback: boolean;
  mayor: number;
  worstOfMonth: number;
  bestOfMonth: number;
  dreadful: number;
  rotten: number;
  unanimous: boolean;
  funny: boolean;
  split: boolean;
  ratingsGiven: number;
  harshJudge: boolean;
  softJudge: boolean;
  ratingChanges: number;
  quickRating: boolean;
  lateRating: boolean;
  given: number;
  everyone: boolean;
  witnessed: number;
  fullHouse: boolean;
  undone: number;
  boomerang: boolean;
  selfReported: number;
  earlyConfession: boolean;
  stars: number;
  fridayStar: boolean;
  grandSlam: boolean;
  aprilFool: boolean;
  holidays: boolean;
  friday13: boolean;
  mondayMorning: boolean;
  lateNight: boolean;
  weekend: boolean;
  haiku: boolean;
  tech: number;
  bar: number;
  knockKnock: boolean;
  family: boolean;
  /** Filled before the collection badges are measured. */
  badges: number;
  allPublic: boolean;
}

interface Definition {
  id: string;
  family: AchievementFamily;
  name: string;
  /** How to earn it. Hidden while a secret badge is locked. */
  description: string;
  flavor: string;
  /** Worn under the name when chosen in the showcase. */
  title: string;
  /** A secret badge: its condition stays hidden, this riddle shows instead. */
  hint?: string;
  /** When it can be earned, for a badge of the calendar. */
  season?: string;
  /** Value needed for each tier, increasing. A single value: a badge without levels. */
  goals: readonly number[];
  tierNames?: readonly string[];
  measure: (f: Facts) => number;
}

const yes = (b: boolean) => (b ? 1 : 0);

export const ACHIEVEMENTS: readonly Definition[] = [
  // Récidive
  {
    id: 'bucheron',
    family: 'recidive',
    name: 'Le Bûcheron',
    description: 'Bâtons reçus des autres (les auto-bâtons ne comptent pas).',
    flavor: 'Chaque bâton compte. Littéralement.',
    title: 'Bûcheron',
    goals: [1, 5, 20, 50, 100],
    tierNames: ['Brindille', 'Fagot', 'Stère', 'Charpente', 'Forêt domaniale'],
    measure: (f) => f.received,
  },
  {
    id: 'hattrick',
    family: 'recidive',
    name: 'Hat-trick',
    description: '3 bâtons reçus pour le même jour, le maximum.',
    flavor: 'Le règlement t’a arrêté. Pas l’inspiration.',
    title: 'Auteur du hat-trick',
    goals: [3],
    measure: (f) => f.mostInADay,
  },
  {
    id: 'feu',
    family: 'recidive',
    name: 'Feu de forêt',
    description: 'Jours ouvrés de suite avec au moins un bâton. Le week-end ne casse pas la série.',
    flavor: 'Ça ne s’éteint plus.',
    title: 'Pyromane du calembour',
    goals: [3, 5, 10, 15, 20],
    measure: (f) => f.streak,
  },
  {
    id: 'retour',
    family: 'recidive',
    name: 'Le Retour',
    description: 'Un bâton après 30 jours sans.',
    flavor: 'On te croyait guéri.',
    title: 'Revenant',
    hint: 'Il faut savoir disparaître pour mieux revenir.',
    goals: [1],
    measure: (f) => yes(f.comeback),
  },
  {
    id: 'maire',
    family: 'recidive',
    name: 'Maire du calembour',
    description: 'Premier du classement à la fin d’un mois.',
    flavor: 'Élu sans campagne.',
    title: 'Maire du calembour',
    goals: [1],
    measure: (f) => f.mayor,
  },
  // Les notes reçues
  {
    id: 'encadre',
    family: 'notes',
    name: 'À encadrer',
    description: 'Une blague à 1,5 de moyenne ou moins (4 votes au moins).',
    flavor: 'Il ne manque que le clou.',
    title: 'Encadré',
    goals: [1],
    measure: (f) => f.dreadful,
  },
  {
    id: 'pantheon',
    family: 'notes',
    name: 'Panthéon',
    description: 'Blagues à 2 de moyenne ou moins (4 votes au moins).',
    flavor: 'Aux grandes blagues, l’équipe reconnaissante.',
    title: 'Panthéonisé',
    goals: [1, 3, 5, 10, 20],
    measure: (f) => f.rotten,
  },
  {
    id: 'palme',
    family: 'notes',
    name: 'Palme d’or pourrie',
    description: 'La blague la plus pourrie d’un mois terminé.',
    flavor: 'Le jury n’a pas eu le choix.',
    title: 'Palme d’or pourrie',
    goals: [1],
    measure: (f) => f.worstOfMonth,
  },
  {
    id: 'genie',
    family: 'notes',
    name: 'Éclair de génie',
    description: 'La meilleure blague d’un mois terminé.',
    flavor: 'Ça arrive aux meilleurs. Même à toi.',
    title: 'Éclair de génie',
    goals: [1],
    measure: (f) => f.bestOfMonth,
  },
  {
    id: 'unanime',
    family: 'notes',
    name: 'Unanimité',
    description: 'Que des 1 sur une blague (4 votes au moins).',
    flavor: 'Le jury s’est levé comme un seul homme.',
    title: 'Unanimement nul',
    goals: [1],
    measure: (f) => yes(f.unanimous),
  },
  {
    id: 'drole',
    family: 'notes',
    name: 'Drôle, en vrai',
    description: 'Une blague à 4,5 de moyenne ou plus (4 votes au moins).',
    flavor: 'Attention, tu deviens drôle. Ressaisis-toi.',
    title: 'Drôle, en vrai',
    goals: [1],
    measure: (f) => yes(f.funny),
  },
  {
    id: 'clivant',
    family: 'notes',
    name: 'Blague clivante',
    description: 'Un 1 et un 5 sur la même blague.',
    flavor: 'Le jury est divisé. La blague aussi.',
    title: 'Clivant',
    goals: [1],
    measure: (f) => yes(f.split),
  },
  // Le jury
  {
    id: 'jure',
    family: 'jury',
    name: 'Juré assidu',
    description: 'Blagues notées.',
    flavor: 'Sans toi, pas de Top 10.',
    title: 'Juré assidu',
    goals: [10, 50, 100, 250, 500],
    measure: (f) => f.ratingsGiven,
  },
  {
    id: 'implacable',
    family: 'jury',
    name: 'Juge implacable',
    description: '20 notes ou plus, à 2 de moyenne ou moins.',
    flavor: 'Tes notes ne pardonnent pas.',
    title: 'Juge implacable',
    goals: [1],
    measure: (f) => yes(f.harshJudge),
  },
  {
    id: 'artichaut',
    family: 'jury',
    name: 'Cœur d’artichaut',
    description: '20 notes ou plus, à 4 de moyenne ou plus.',
    flavor: 'Tu trouves tout drôle. On t’aime quand même.',
    title: 'Cœur d’artichaut',
    goals: [1],
    measure: (f) => yes(f.softJudge),
  },
  {
    id: 'girouette',
    family: 'jury',
    name: 'Girouette',
    description: 'Changer 10 fois une note déjà donnée.',
    flavor: 'Le vent tourne, la note aussi.',
    title: 'Girouette',
    goals: [10],
    measure: (f) => f.ratingChanges,
  },
  {
    id: 'degaine',
    family: 'jury',
    name: 'Gâchette facile',
    description: 'Noter une blague moins de 2 minutes après son bâton.',
    flavor: 'Tu avais la note avant la chute.',
    title: 'Gâchette facile',
    goals: [1],
    measure: (f) => yes(f.quickRating),
  },
  {
    id: 'archeo',
    family: 'jury',
    name: 'Archéologue',
    description: 'Noter une blague le dernier jour du vote.',
    flavor: 'Retrouvée lors de fouilles.',
    title: 'Archéologue',
    goals: [1],
    measure: (f) => yes(f.lateRating),
  },
  // Le greffe
  {
    id: 'greffier',
    family: 'greffe',
    name: 'Greffier',
    description: 'Bâtons mis aux autres.',
    flavor: 'Quelqu’un doit bien tenir les comptes.',
    title: 'Greffier',
    goals: [1, 10, 25, 50, 100],
    measure: (f) => f.given,
  },
  {
    id: 'tournee',
    family: 'greffe',
    name: 'Tournée générale',
    description: 'Avoir mis un bâton à chaque membre de l’équipe.',
    flavor: 'Personne n’est oublié.',
    title: 'Tournée générale',
    goals: [1],
    measure: (f) => yes(f.everyone),
  },
  {
    id: 'temoin',
    family: 'greffe',
    name: 'Témoin clé',
    description: 'Cité comme témoin.',
    flavor: 'Toujours là au mauvais moment.',
    title: 'Témoin clé',
    goals: [5, 10, 25, 50, 100],
    measure: (f) => f.witnessed,
  },
  {
    id: 'comble',
    family: 'greffe',
    name: 'Salle comble',
    description: 'Une blague avec 5 témoins, le maximum.',
    flavor: 'Il y avait du monde. Beaucoup trop.',
    title: 'Tête d’affiche',
    goals: [1],
    measure: (f) => yes(f.fullHouse),
  },
  {
    id: 'tremble',
    family: 'greffe',
    name: 'Main tremblante',
    description: 'Annuler un bâton qu’on vient de mettre.',
    flavor: 'Le doute t’habite.',
    title: 'Main tremblante',
    goals: [1],
    measure: (f) => f.undone,
  },
  {
    id: 'boomerang',
    family: 'greffe',
    name: 'Boomerang',
    description: 'Un bâton reçu de quelqu’un à qui on en a mis un, pour le même jour.',
    flavor: 'Œil pour œil, bâton pour bâton.',
    title: 'Boomerang',
    goals: [1],
    measure: (f) => yes(f.boomerang),
  },
  // Mea culpa
  {
    id: 'honnete',
    family: 'aveux',
    name: 'Honnêteté intellectuelle',
    description: 'Première auto-dénonciation.',
    flavor: 'Faute avouée, à moitié pardonnée.',
    title: 'Honnête',
    goals: [1],
    measure: (f) => f.selfReported,
  },
  {
    id: 'confession',
    family: 'aveux',
    name: 'Confessionnal',
    description: '10 auto-dénonciations.',
    flavor: 'Mon père, j’ai fait un jeu de mots.',
    title: 'Pénitent',
    goals: [10],
    measure: (f) => f.selfReported,
  },
  {
    id: 'preventif',
    family: 'aveux',
    name: 'Bâton préventif',
    description: 'S’auto-dénoncer avant 9 h.',
    flavor: 'Je sens que ça va être une journée.',
    title: 'Prévoyant',
    hint: 'Il est bien tôt pour avouer quoi que ce soit.',
    goals: [1],
    measure: (f) => yes(f.earlyConfession),
  },
  // Étoiles
  {
    id: 'filante',
    family: 'etoiles',
    name: 'Étoile filante',
    description: 'Première étoile reçue.',
    flavor: 'Fais un vœu : pas en prod.',
    title: 'Étoile filante',
    goals: [1],
    measure: (f) => f.stars,
  },
  {
    id: 'constellation',
    family: 'etoiles',
    name: 'Constellation',
    description: 'Étoiles reçues.',
    flavor: 'On voit ta trace dans le ciel. Et dans les logs.',
    title: 'Constellation',
    goals: [3, 5, 10, 20, 50],
    measure: (f) => f.stars,
  },
  {
    id: 'prodvendredi',
    family: 'etoiles',
    name: 'Mise en prod du vendredi',
    description: 'Une étoile reçue un vendredi après 16 h.',
    flavor: 'Bon week-end à l’astreinte.',
    title: 'Pilote du vendredi',
    hint: 'Ce qui se déploie le vendredi…',
    goals: [1],
    measure: (f) => yes(f.fridayStar),
  },
  {
    id: 'chelem',
    family: 'etoiles',
    name: 'Grand Chelem',
    description: 'Un bâton et une étoile le même jour.',
    flavor: 'Belle journée, vraiment.',
    title: 'Grand chelem',
    goals: [1],
    measure: (f) => yes(f.grandSlam),
  },
  // Calendrier
  {
    id: 'poisson',
    family: 'calendrier',
    name: 'Poisson pas frais',
    description: 'Une blague du 1er avril.',
    flavor: 'Pas besoin de l’accrocher dans le dos.',
    title: 'Poisson pas frais',
    season: 'Le 1er avril',
    goals: [1],
    measure: (f) => yes(f.aprilFool),
  },
  {
    id: 'papillote',
    family: 'calendrier',
    name: 'Papillote d’or',
    description: 'Une blague racontée entre le 24 et le 31 décembre.',
    flavor: 'Elle aurait dû rester dans l’emballage.',
    title: 'Papillote d’or',
    season: 'Du 24 au 31 décembre',
    goals: [1],
    measure: (f) => yes(f.holidays),
  },
  {
    id: 'vendredi13',
    family: 'calendrier',
    name: 'Vendredi 13',
    description: 'Une blague racontée un vendredi 13.',
    flavor: 'Ça porte malheur. Surtout au public.',
    title: 'Chat noir',
    hint: 'Tu es superstitieux ?',
    goals: [1],
    measure: (f) => yes(f.friday13),
  },
  {
    id: 'lundi',
    family: 'calendrier',
    name: 'Lundi matin',
    description: 'Un bâton reçu un lundi avant 10 h.',
    flavor: 'Même pas réveillé et déjà coupable.',
    title: 'Lève-tôt du lundi',
    goals: [1],
    measure: (f) => yes(f.mondayMorning),
  },
  {
    id: 'metro',
    family: 'calendrier',
    name: 'Dernier métro',
    description: 'Un bâton reçu après 19 h.',
    flavor: 'Il y a des heures pour ça. Pas celle-là.',
    title: 'Noctambule',
    goals: [1],
    measure: (f) => yes(f.lateNight),
  },
  {
    id: 'heuresup',
    family: 'calendrier',
    name: 'Heures sup',
    description: 'Une blague racontée un samedi ou un dimanche.',
    flavor: 'Droit à la déconnexion : refusé.',
    title: 'Stakhanoviste',
    goals: [1],
    measure: (f) => yes(f.weekend),
  },
  // La blague elle-même
  {
    id: 'haiku',
    family: 'citations',
    name: 'Haïku',
    description: 'Une blague de moins de 40 caractères, à 2 de moyenne ou moins.',
    flavor: 'Court. Dense. Pourri.',
    title: 'Poète',
    goals: [1],
    measure: (f) => yes(f.haiku),
  },
  {
    id: 'fullstack',
    family: 'citations',
    name: 'Full-stack',
    description: 'Blagues qui parlent technique (Docker, Java, SQL, cache, regex…).',
    flavor: 'Du front au back, rien n’est épargné.',
    title: 'Full-stack',
    goals: [3, 5, 10, 20, 50],
    measure: (f) => f.tech,
  },
  {
    id: 'bar',
    family: 'citations',
    name: 'Entre dans un bar',
    description: '3 blagues où quelque chose « entre dans un bar ».',
    flavor: 'Le barman en a vu passer d’autres.',
    title: 'Habitué du bar',
    hint: 'Un SQL, un octet et un CSV…',
    goals: [3],
    measure: (f) => f.bar,
  },
  {
    id: 'toctoc',
    family: 'citations',
    name: 'Toc toc',
    description: 'Une blague qui commence par « Toc toc ».',
    flavor: 'Personne n’a ouvert.',
    title: 'Portier',
    hint: 'Qui est là ?',
    goals: [1],
    measure: (f) => yes(f.knockKnock),
  },
  {
    id: 'monsieur',
    family: 'citations',
    name: 'Monsieur et Madame',
    description: '« Monsieur et Madame … ont un fils » (ou une fille).',
    flavor: 'Comment l’ont-ils appelé ? On ne dira rien.',
    title: 'Officier d’état civil',
    hint: 'Une famille au nom très étrange.',
    goals: [1],
    measure: (f) => yes(f.family),
  },
  // Collection
  {
    id: 'collection',
    family: 'collection',
    name: 'Collectionneur',
    description: 'Badges débloqués.',
    flavor: 'Il en manque toujours un.',
    title: 'Collectionneur',
    goals: [5, 10, 20, 30, 40],
    measure: (f) => f.badges,
  },
  {
    id: 'complet',
    family: 'collection',
    name: 'Complétionniste pourri',
    description: 'Tous les badges qui ne sont pas secrets.',
    flavor: 'Va prendre l’air.',
    title: 'Complétionniste',
    goals: [1],
    measure: (f) => yes(f.allPublic),
  },
];

const BY_ID = new Map(ACHIEVEMENTS.map((d) => [d.id, d]));

export function isAchievementId(id: string): boolean {
  return BY_ID.has(id);
}

// ---------------------------------------------------------------- read models

export interface AchievementView {
  id: string;
  family: AchievementFamily;
  familyLabel: string;
  /** Null for a secret badge nobody has found yet. */
  name: string | null;
  /** How to earn it; null while a secret badge is locked. */
  description: string | null;
  flavor: string | null;
  /** What one wears under one's name with this badge; null while a secret badge is locked. */
  title: string | null;
  /** The riddle of a secret badge, while it is locked. */
  hint: string | null;
  secret: boolean;
  season: string | null;
  /** 0 = locked; badges without levels go up to 1. */
  tier: number;
  maxTier: number;
  /** Name of the tier reached, for a badge with levels. */
  tierName: string | null;
  /** Every level of a badge with levels, empty otherwise. */
  tiers: { goal: number; name: string }[];
  /** Towards the next level, when there is something to count. */
  progress: { current: number; goal: number } | null;
  /** Members of the team who have it. */
  holders: number;
}

export interface MemberAchievements {
  member: MemberView;
  /** Members in the team, to read `holders` against. */
  team: number;
  unlocked: number;
  total: number;
  /** Pinned badges still unlocked; the rarest ones until the member chooses. */
  showcase: string[];
  /** Whether the member chose the showcase (ShowcaseChanged) or it is the default one. */
  showcaseChosen: boolean;
  /** The title worn under the name, if any. */
  title: { id: string; text: string } | null;
  achievements: AchievementView[];
}

export interface TeamAchievementRow {
  member: MemberView;
  unlocked: number;
  /** The badge fewest teammates have, to show next to the name. */
  rarest: { id: string; name: string; family: AchievementFamily; holders: number } | null;
  title: string | null;
}

/** Tier reached per badge, for every member. */
type Table = Map<MemberId, Map<string, { tier: number; value: number }>>;

/** Badges a member has unlocked right now. */
export function unlockedAchievements(state: State, memberId: MemberId, now: Date): Set<string> {
  const mine = evaluate(state, now).get(memberId);
  return new Set([...(mine ?? [])].filter(([, r]) => r.tier > 0).map(([id]) => id));
}

export function memberAchievements(
  state: State,
  memberId: MemberId,
  now: Date,
): MemberAchievements | null {
  const member = state.members.get(memberId);
  if (!member) return null;
  const table = evaluate(state, now);
  const mine = table.get(memberId)!;
  const holders = holdersOf(table);
  const achievements = ACHIEVEMENTS.map((d) => view(d, mine.get(d.id)!, holders.get(d.id) ?? 0));
  const unlocked = achievements.filter((a) => a.tier > 0);
  const owned = new Set(unlocked.map((a) => a.id));
  const chosen = member.showcase;
  const showcase = chosen
    ? chosen.pinned.filter((id) => owned.has(id))
    : byRarity(unlocked)
        .slice(0, ACHIEVEMENT_RULES.showcaseMax)
        .map((a) => a.id);
  const titleId = chosen?.title && owned.has(chosen.title) ? chosen.title : null;
  return {
    member: memberView(state, memberId),
    team: state.members.size,
    unlocked: unlocked.length,
    total: ACHIEVEMENTS.length,
    showcase,
    showcaseChosen: Boolean(chosen),
    title: titleId ? { id: titleId, text: BY_ID.get(titleId)!.title } : null,
    achievements,
  };
}

/** One row per member: how many badges, the rarest one and the title, for the ranking. */
export function teamAchievements(state: State, now: Date): TeamAchievementRow[] {
  const table = evaluate(state, now);
  const holders = holdersOf(table);
  return [...table].map(([memberId, results]) => {
    const unlocked = ACHIEVEMENTS.map((d) =>
      view(d, results.get(d.id)!, holders.get(d.id) ?? 0),
    ).filter((a) => a.tier > 0);
    const rarest = byRarity(unlocked)[0];
    const titleId = state.members.get(memberId)?.showcase?.title;
    return {
      member: memberView(state, memberId),
      unlocked: unlocked.length,
      rarest: rarest
        ? { id: rarest.id, name: rarest.name!, family: rarest.family, holders: rarest.holders }
        : null,
      title: titleId && results.get(titleId)?.tier ? BY_ID.get(titleId)!.title : null,
    };
  });
}

function view(
  d: Definition,
  result: { tier: number; value: number },
  holders: number,
): AchievementView {
  const locked = result.tier === 0;
  const hidden = Boolean(d.hint) && locked;
  const tiered = d.goals.length > 1;
  const names = d.tierNames ?? TIER_NAMES;
  const next = d.goals[result.tier];
  return {
    id: d.id,
    family: d.family,
    familyLabel: ACHIEVEMENT_FAMILIES[d.family],
    // A secret shows its name once someone found it; its condition only to those who have it.
    name: hidden && holders === 0 ? null : d.name,
    description: hidden ? null : d.description,
    flavor: hidden ? null : d.flavor,
    title: hidden ? null : d.title,
    hint: hidden ? (d.hint ?? null) : null,
    secret: Boolean(d.hint),
    season: d.season ?? null,
    tier: result.tier,
    maxTier: d.goals.length,
    tierName: tiered && result.tier > 0 ? names[result.tier - 1]! : null,
    tiers: tiered ? d.goals.map((goal, i) => ({ goal, name: names[i]! })) : [],
    progress:
      next !== undefined && next > 1 && !hidden
        ? { current: Math.min(result.value, next), goal: next }
        : null,
    holders,
  };
}

/** Fewest holders first, then secrets, then the highest tier, then the catalogue order. */
function byRarity(views: AchievementView[]): AchievementView[] {
  return [...views].sort(
    (a, b) => a.holders - b.holders || Number(b.secret) - Number(a.secret) || b.tier - a.tier,
  );
}

function holdersOf(table: Table): Map<string, number> {
  const holders = new Map<string, number>();
  for (const results of table.values()) {
    for (const [id, r] of results) if (r.tier > 0) holders.set(id, (holders.get(id) ?? 0) + 1);
  }
  return holders;
}

function tierOf(d: Definition, value: number): number {
  return d.goals.filter((goal) => value >= goal).length;
}

function evaluate(state: State, now: Date): Table {
  const facts = factsOf(state, now);
  const table: Table = new Map();
  const collection = ACHIEVEMENTS.filter((d) => d.family === 'collection');
  for (const [memberId, f] of facts) {
    const results = new Map<string, { tier: number; value: number }>();
    for (const d of ACHIEVEMENTS) {
      if (d.family === 'collection') continue;
      const value = d.measure(f);
      results.set(d.id, { tier: tierOf(d, value), value });
    }
    f.badges = [...results.values()].filter((r) => r.tier > 0).length;
    f.allPublic = ACHIEVEMENTS.every(
      (d) => d.family === 'collection' || d.hint || (results.get(d.id)?.tier ?? 0) > 0,
    );
    for (const d of collection) {
      const value = d.measure(f);
      results.set(d.id, { tier: tierOf(d, value), value });
    }
    table.set(memberId, results);
  }
  return table;
}

// ---------------------------------------------------------------- facts

function factsOf(state: State, now: Date): Map<MemberId, Facts> {
  const facts = new Map<MemberId, Facts>();
  for (const id of state.members.keys()) facts.set(id, blankFacts());
  const of = (id: MemberId) => facts.get(id);
  const active = [...state.batons.values()].filter((b) => b.status === 'active');
  const thisMonth = utcDay(now).slice(0, 7);

  const receivedDays = new Map<MemberId, string[]>();
  const fromOthersPerDay = new Map<string, number>();
  const givenTo = new Map<MemberId, Set<MemberId>>();
  const pairs = new Set<string>();
  const perMonth = new Map<string, Map<MemberId, number>>();

  for (const b of active) {
    const local = localTime(b.givenAt);
    const weekday = weekdayOf(b.jokeDate);
    const month = b.jokeDate.slice(0, 7);
    // Once per joke: its witnesses, its raters, and the bâton its giver gave.
    for (const w of b.witnesses) {
      const witness = of(w);
      if (witness) witness.witnessed += 1;
    }
    raterFacts(b, of);
    const giver = of(b.giverId);
    if (giver && b.authors.some((a) => a !== b.giverId)) giver.given += 1;

    // Once per author: a joke told together counts for each of them (#96).
    for (const authorId of b.authors) {
      const target = of(authorId);
      if (!target) continue;
      const self = b.giverId === authorId;
      push(receivedDays, authorId, b.jokeDate);
      const counts = perMonth.get(month) ?? new Map<MemberId, number>();
      counts.set(authorId, (counts.get(authorId) ?? 0) + 1);
      perMonth.set(month, counts);

      if (self) {
        target.selfReported += 1;
        if (local.hour < ACHIEVEMENT_RULES.confessionBeforeHour) target.earlyConfession = true;
      } else {
        target.received += 1;
        const key = `${authorId}|${b.jokeDate}`;
        const n = (fromOthersPerDay.get(key) ?? 0) + 1;
        fromOthersPerDay.set(key, n);
        target.mostInADay = Math.max(target.mostInADay, n);
        const set = givenTo.get(b.giverId) ?? new Set<MemberId>();
        set.add(authorId);
        givenTo.set(b.giverId, set);
        pairs.add(`${b.giverId}|${authorId}|${b.jokeDate}`);
      }
      if (b.witnesses.length >= RULES.maxWitnesses) target.fullHouse = true;

      if (b.jokeDate.slice(5) === '04-01') target.aprilFool = true;
      if (b.jokeDate.slice(5, 7) === '12' && b.jokeDate.slice(8) >= '24') target.holidays = true;
      if (b.jokeDate.slice(8) === '13' && weekday === 4) target.friday13 = true;
      if (weekday >= 5) target.weekend = true;
      if (weekdayOf(local.day) === 0 && local.hour < ACHIEVEMENT_RULES.mondayBeforeHour) {
        target.mondayMorning = true;
      }
      if (local.hour >= ACHIEVEMENT_RULES.lateAfterHour) target.lateNight = true;

      authorRatingFacts(b, target);
      // The text of a secret joke stays between its authors, its giver and the witnesses (#83).
      if (!b.hidden) quoteFacts(b, target);
    }
  }

  for (const b of state.batons.values()) {
    if (b.status === 'undone') {
      const giver = of(b.giverId);
      if (giver) giver.undone += 1;
    }
  }

  for (const [giverId, targets] of givenTo) {
    const others = [...state.members.keys()].filter((id) => id !== giverId);
    of(giverId)!.everyone = others.length >= 2 && others.every((id) => targets.has(id));
  }
  for (const key of pairs) {
    const [giverId, targetId, day] = key.split('|') as [MemberId, MemberId, string];
    if (pairs.has(`${targetId}|${giverId}|${day}`)) of(giverId)!.boomerang = true;
  }

  for (const [id, days] of receivedDays) {
    const f = of(id)!;
    f.streak = longestStreak(days);
    const sorted = [...new Set(days)].sort();
    f.comeback = sorted.some(
      (day, i) =>
        i > 0 &&
        Date.parse(day) - Date.parse(sorted[i - 1]!) >= ACHIEVEMENT_RULES.comebackDays * DAY,
    );
  }

  // Months already over: the leader of the board, the worst joke and the best one.
  for (const [month, counts] of perMonth) {
    if (month >= thisMonth) continue;
    const most = Math.max(...counts.values());
    for (const [id, n] of counts) if (n === most) of(id)!.mayor += 1;
  }
  for (const [kind, baton] of monthlyExtremes(active, thisMonth)) {
    for (const authorId of baton.authors) {
      const f = of(authorId);
      if (f && kind === 'worst') f.worstOfMonth += 1;
      if (f && kind === 'best') f.bestOfMonth += 1;
    }
  }

  for (const [raterId, changes] of state.ratingChanges) {
    const f = of(raterId);
    if (f) f.ratingChanges = changes;
  }
  for (const f of facts.values()) {
    f.harshJudge =
      f.ratingsGiven >= ACHIEVEMENT_RULES.judgeMinRatings &&
      f.ratingSum / f.ratingsGiven <= ACHIEVEMENT_RULES.judgeHarshAverage;
    f.softJudge =
      f.ratingsGiven >= ACHIEVEMENT_RULES.judgeMinRatings &&
      f.ratingSum / f.ratingsGiven >= ACHIEVEMENT_RULES.judgeSoftAverage;
  }

  const starDays = new Map<MemberId, string[]>();
  for (const s of state.stars.values()) {
    if (s.status !== 'active') continue;
    const f = of(s.targetId);
    if (!f) continue;
    f.stars += 1;
    const local = localTime(s.givenAt);
    if (weekdayOf(local.day) === 4 && local.hour >= ACHIEVEMENT_RULES.fridayStarAfterHour) {
      f.fridayStar = true;
    }
    push(starDays, s.targetId, local.day);
  }
  for (const [id, days] of starDays) {
    const jokes = new Set(receivedDays.get(id) ?? []);
    if (days.some((day) => jokes.has(day))) of(id)!.grandSlam = true;
  }
  return facts;
}

/** What the raters of a joke did: once per joke, however many authors it has. */
function raterFacts(b: Baton, of: (id: MemberId) => Facts | undefined) {
  if (b.hidden) return;
  const givenAt = Date.parse(b.givenAt);
  for (const [raterId, value] of b.ratings) {
    const rater = of(raterId);
    if (!rater) continue;
    rater.ratingsGiven += 1;
    rater.ratingSum += value;
    const ratedAt = b.ratedAt.get(raterId);
    if (ratedAt) {
      const delay = Date.parse(ratedAt) - givenAt;
      if (delay < ACHIEVEMENT_RULES.quickRatingMs) rater.quickRating = true;
      if (delay >= ACHIEVEMENT_RULES.lateRatingMs) rater.lateRating = true;
    }
  }
}

/** What a joke's ratings say about each of its authors. */
function authorRatingFacts(b: Baton, target: Facts) {
  if (b.hidden) return;
  const summary = ratingSummary(b);
  if (summary.histogram[0] > 0 && summary.histogram[4] > 0) target.split = true;
  if (summary.count < ACHIEVEMENT_RULES.minVotes || summary.average === null) return;
  const average = summary.average;
  if (average <= ACHIEVEMENT_RULES.dreadfulAverage) target.dreadful += 1;
  if (average <= ACHIEVEMENT_RULES.rottenAverage) target.rotten += 1;
  if (average >= ACHIEVEMENT_RULES.funnyAverage) target.funny = true;
  if (summary.histogram[0] === summary.count) target.unanimous = true;
  if (
    b.quote.length < ACHIEVEMENT_RULES.haikuMaxLength &&
    average <= ACHIEVEMENT_RULES.rottenAverage
  ) {
    target.haiku = true;
  }
}

/** Plain lower-case letters, no accents, straight apostrophes: what the quote badges read. */
export function normalizeQuote(quote: string): string {
  return quote.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘`]/g, "'").toLowerCase();
}

const TECH_WORDS = [
  'algo',
  'algorithme',
  'api',
  'appli',
  'backend',
  'backup',
  'bdd',
  'binaire',
  'bit',
  'bug',
  'byte',
  'cache',
  'clavier',
  'cloud',
  'cobol',
  'code',
  'codeur',
  'commit',
  'compilateur',
  'compilation',
  'compiler',
  'cpu',
  'css',
  'csv',
  'daily',
  'debug',
  'debugger',
  'deploiement',
  'deployer',
  'deploy',
  'dev',
  'developpeur',
  'developpeuse',
  'docker',
  'excel',
  'framework',
  'frontend',
  'git',
  'html',
  'http',
  'https',
  'ide',
  'informatique',
  'internet',
  'java',
  'javascript',
  'jira',
  'json',
  'kubernetes',
  'legacy',
  'linux',
  'logiciel',
  'merge',
  'minitel',
  'mysql',
  'nibble',
  'npm',
  'null',
  'octet',
  'ordinateur',
  'php',
  'pixel',
  'prod',
  'production',
  'python',
  'ram',
  'react',
  'refacto',
  'regex',
  'release',
  'reseau',
  'rust',
  'scala',
  'serveur',
  'sprint',
  'sql',
  'stack',
  'tcp',
  'thread',
  'typescript',
  'udp',
  'undefined',
  'wifi',
  'windows',
];
const TECH = new RegExp(`\\b(?:${TECH_WORDS.join('|')})(?:s|x)?\\b`);
const BAR = /entre dans un bar/;
const KNOCK = /^\W*toc\W+toc\b/;
const FAMILY = /monsieur et madame .+ ont une? (?:fils|fille)/;

function quoteFacts(b: Baton, target: Facts) {
  const quote = normalizeQuote(b.quote);
  if (TECH.test(quote)) target.tech += 1;
  if (BAR.test(quote)) target.bar += 1;
  if (KNOCK.test(quote)) target.knockKnock = true;
  if (FAMILY.test(quote)) target.family = true;
}

/** The worst and the best joke of each month already over, ranked like the Top 10. */
function monthlyExtremes(active: Baton[], thisMonth: string): ['worst' | 'best', Baton][] {
  const byMonth = new Map<string, { baton: Baton; score: number; votes: number }[]>();
  for (const b of active) {
    const month = b.jokeDate.slice(0, 7);
    if (b.hidden || month >= thisMonth) continue;
    const summary = ratingSummary(b);
    if (summary.count < ACHIEVEMENT_RULES.minVotes) continue;
    const list = byMonth.get(month) ?? [];
    list.push({ baton: b, score: bayesianScore(summary), votes: summary.count });
    byMonth.set(month, list);
  }
  const result: ['worst' | 'best', Baton][] = [];
  for (const list of byMonth.values()) {
    const ties = (a: (typeof list)[number], b: (typeof list)[number]) =>
      b.votes - a.votes ||
      b.baton.jokeDate.localeCompare(a.baton.jokeDate) ||
      b.baton.givenAt.localeCompare(a.baton.givenAt);
    result.push(['worst', [...list].sort((a, b) => a.score - b.score || ties(a, b))[0]!.baton]);
    result.push(['best', [...list].sort((a, b) => b.score - a.score || ties(a, b))[0]!.baton]);
  }
  return result;
}

function blankFacts(): Facts {
  return {
    received: 0,
    mostInADay: 0,
    streak: 0,
    comeback: false,
    mayor: 0,
    worstOfMonth: 0,
    bestOfMonth: 0,
    dreadful: 0,
    rotten: 0,
    unanimous: false,
    funny: false,
    split: false,
    ratingsGiven: 0,
    ratingSum: 0,
    harshJudge: false,
    softJudge: false,
    ratingChanges: 0,
    quickRating: false,
    lateRating: false,
    given: 0,
    everyone: false,
    witnessed: 0,
    fullHouse: false,
    undone: 0,
    boomerang: false,
    selfReported: 0,
    earlyConfession: false,
    stars: 0,
    fridayStar: false,
    grandSlam: false,
    aprilFool: false,
    holidays: false,
    friday13: false,
    mondayMorning: false,
    lateNight: false,
    weekend: false,
    haiku: false,
    tech: 0,
    bar: 0,
    knockKnock: false,
    family: false,
    badges: 0,
    allPublic: false,
  };
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}
