import { useContext, useEffect, useState } from 'react';
import watermelonManager from '../database/watermelonManager';
import { useData } from '../providers/DataProvider';
import { AuthContext } from '../providers/AuthProvider';
import { logger } from '../utils/logger';

const minimalContext = (username) => ({
  user: { name: username, email: username, id: username },
  accessible_projects: [],
  accessible_regions: [],
  assignments: [],
  permissions: {},
});

/**
 * The signed-in user's context (roles, assignments), loaded the same way
 * IssueActions loads it: from DataManager once data services are initialized,
 * else from the copy stored in WatermelonDB, else a minimal context.
 *
 * Reading dataManager.getUserContext() once during render returns null on a
 * cold start, before DataManager has initialized, and nothing re-reads it
 * afterwards. This hook re-runs when data services finish initializing or
 * the user changes, so role checks (restricted categories) see the real
 * context. `loading` stays true until a context has been resolved.
 *
 * @returns {{ userContext: Object|null, loading: boolean }}
 */
const useUserContext = () => {
  const { credentials } = useContext(AuthContext);
  const username = credentials?.username;
  const { isDataInitialized, dataManager } = useData();
  const [userContext, setUserContext] = useState(null);

  useEffect(() => {
    if (!isDataInitialized) return undefined;
    let cancelled = false;

    const load = async () => {
      let context = dataManager?.getUserContext?.() || null;
      if (!context && username) {
        try {
          const stored = await watermelonManager.getUserContext(username);
          if (stored)
            context = { user: { name: username, email: username, id: username }, ...stored };
        } catch (error) {
          logger.warn('useUserContext: could not read the stored user context', error);
        }
      }
      if (!cancelled) setUserContext(context || minimalContext(username));
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [isDataInitialized, dataManager, username]);

  return { userContext, loading: !isDataInitialized || !userContext };
};

export default useUserContext;
