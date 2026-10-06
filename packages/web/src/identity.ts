import { useCallback, useState } from 'react';

// Local mode only: who you are is a choice stored in this browser. Real authentication
// replaces this when hosting is decided.
const KEY = 'batonator.memberId';

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function useIdentity() {
  const [memberId, setMemberId] = useState<string | null>(read);
  const choose = useCallback((id: string | null) => {
    try {
      if (id) localStorage.setItem(KEY, id);
      else localStorage.removeItem(KEY);
    } catch {
      // Storage blocked: the choice lasts until the page reloads.
    }
    setMemberId(id);
  }, []);
  return { memberId, choose };
}
