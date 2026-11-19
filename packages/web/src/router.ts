import { useEffect, useState } from 'react';
import type { TopKind } from '@batonator/domain';

export type Route =
  | { name: 'board' }
  | { name: 'top'; kind: TopKind }
  | { name: 'stats' }
  | { name: 'rewinds' }
  /** A colleague's Rewind when `memberId` is set: the link they shared. */
  | { name: 'rewind'; key: string; memberId?: string }
  | { name: 'joke'; id: string }
  | { name: 'member'; id: string };

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, '') || '/';
  const joke = /^\/blague\/([^/]+)$/.exec(path);
  if (joke?.[1]) return { name: 'joke', id: decodeURIComponent(joke[1]) };
  const member = /^\/membre\/([^/]+)$/.exec(path);
  if (member?.[1]) return { name: 'member', id: decodeURIComponent(member[1]) };
  if (path === '/top') return { name: 'top', kind: 'worst' };
  if (path === '/top/meilleures') return { name: 'top', kind: 'best' };
  if (path === '/stats') return { name: 'stats' };
  if (path === '/rewind') return { name: 'rewinds' };
  const rewind = /^\/rewind\/([^/]+)(?:\/([^/]+))?$/.exec(path);
  if (rewind?.[1]) {
    const key = decodeURIComponent(rewind[1]);
    return rewind[2]
      ? { name: 'rewind', key, memberId: decodeURIComponent(rewind[2]) }
      : { name: 'rewind', key };
  }
  return { name: 'board' };
}

export const href = {
  board: '#/',
  top: '#/top',
  topBest: '#/top/meilleures',
  stats: '#/stats',
  rewinds: '#/rewind',
  rewind: (key: string, memberId?: string) =>
    `#/rewind/${encodeURIComponent(key)}${memberId ? `/${encodeURIComponent(memberId)}` : ''}`,
  joke: (id: string) => `#/blague/${encodeURIComponent(id)}`,
  member: (id: string) => `#/membre/${encodeURIComponent(id)}`,
};

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
