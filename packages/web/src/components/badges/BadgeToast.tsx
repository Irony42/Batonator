import { useCallback, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { AchievementView } from '@batonator/domain';
import { api } from '../../api';
import { href } from '../../router';
import { BadgeArt } from './BadgeArt';
import { levelLabel, unlockedKeys } from './rarity';

const KEY = 'batonator.badges.';
const SHOWN_MS = 9000;

/** Badges this browser already announced for a member; null the very first time. */
function readSeen(memberId: string): string[] | null {
  try {
    const raw = localStorage.getItem(KEY + memberId);
    return raw === null ? null : (JSON.parse(raw) as string[]);
  } catch {
    return null;
  }
}

function writeSeen(memberId: string, keys: string[]) {
  try {
    localStorage.setItem(KEY + memberId, JSON.stringify(keys));
  } catch {
    // Storage blocked: the next visit announces them again, nothing worse.
  }
}

type News = { kind: 'new'; badges: AchievementView[] } | { kind: 'catch-up'; count: number };

/**
 * « Nouveau badge ! » for my own badges, the moment they appear. Never in the way: a toast, not a
 * dialog, that goes away on its own. The first visit after the badges arrive says how many one
 * already had without knowing.
 */
export function BadgeToast({ memberId }: { memberId: string }) {
  const mine = useQuery({
    queryKey: ['achievements', memberId],
    queryFn: () => api.achievements(memberId),
    refetchInterval: 30_000,
  });
  // What was already announced: undefined until the badges load, null on the very first visit.
  const [seen, setSeen] = useState<string[] | null | undefined>(undefined);
  const achievements = mine.data?.achievements;
  const keys = achievements ? unlockedKeys(achievements) : [];
  if (achievements && seen === undefined) {
    const stored = readSeen(memberId);
    // A newcomer without any badge yet: their first badge is news, not a catch-up.
    if (stored === null && keys.length === 0) writeSeen(memberId, []);
    setSeen(stored === null && keys.length === 0 ? [] : stored);
  }

  let news: News | null = null;
  if (achievements && seen === null && keys.length > 0) {
    news = { kind: 'catch-up', count: keys.length };
  } else if (achievements && seen) {
    const fresh = achievements.filter((a) => a.tier > 0 && !seen.includes(`${a.id}:${a.tier}`));
    if (fresh.length > 0) news = { kind: 'new', badges: fresh };
  }

  // Once shown (closed, followed or timed out), these badges are not news anymore.
  const shownKeys = news ? keys.join(',') : '';
  const dismiss = useCallback(() => {
    const now = shownKeys ? shownKeys.split(',') : [];
    writeSeen(memberId, now);
    setSeen(now);
  }, [memberId, shownKeys]);
  useEffect(() => {
    if (!shownKeys) return;
    const timer = window.setTimeout(dismiss, SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, [shownKeys, dismiss]);

  // The live region stays in place so screen readers announce what appears in it.
  if (!news) return <div className="badge-toast-zone" aria-live="polite" />;
  const first = news.kind === 'new' ? news.badges[0]! : null;
  return (
    <div className="badge-toast-zone" aria-live="polite">
      <aside className="badge-toast" aria-label="Badges">
        {first && <BadgeArt badge={first} size="m" />}
        <p>
          {first ? (
            <>
              <strong>Nouveau badge !</strong> {first.name}
              {levelLabel(first) ? ` · ${levelLabel(first)}` : ''}
              {news.kind === 'new' && news.badges.length > 1
                ? ` (et ${news.badges.length - 1} autre${news.badges.length > 2 ? 's' : ''})`
                : ''}
            </>
          ) : (
            <>
              <strong>Les badges sont arrivés.</strong> Tu en avais déjà{' '}
              {news.kind === 'catch-up' ? news.count : 0} sans le savoir.
            </>
          )}{' '}
          <a href={`${href.member(memberId)}`} onClick={dismiss}>
            Voir ma salle des trophées
          </a>
        </p>
        <button type="button" className="badge-toast-close" aria-label="Fermer" onClick={dismiss}>
          <span aria-hidden="true">×</span>
        </button>
      </aside>
    </div>
  );
}
