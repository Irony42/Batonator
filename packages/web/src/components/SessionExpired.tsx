import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { isSessionExpired } from '../api';

/** True once any request found the Access session expired (#82). Only a reload clears it. */
export function useSessionExpired(): boolean {
  const queryClient = useQueryClient();
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const queries = queryClient.getQueryCache().subscribe((event) => {
      if (isSessionExpired(event.query.state.error)) setExpired(true);
    });
    const mutations = queryClient.getMutationCache().subscribe((event) => {
      if (isSessionExpired(event.mutation?.state.error)) setExpired(true);
    });
    return () => {
      queries();
      mutations();
    };
  }, [queryClient]);
  return expired;
}

/** A full page load goes through Access again, which shows its login page. */
export function SessionExpired() {
  return (
    <section className="panel identity" aria-labelledby="expired-title">
      <h1 id="expired-title" className="hand">
        Ta session a expiré
      </h1>
      <p>
        Par sécurité, l’accès se referme au bout d’un moment. Rien n’est perdu : tous les bâtons
        sont bien au chaud.
      </p>
      <button type="button" className="btn btn-red" onClick={() => window.location.reload()}>
        Se reconnecter
      </button>
    </section>
  );
}
