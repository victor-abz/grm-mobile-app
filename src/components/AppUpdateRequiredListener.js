import { useEffect } from 'react';
import WatermelonSyncManager, {
  SYNC_PHASE_UPDATE_REQUIRED,
} from '../services/WatermelonSyncManager';
import i18n from '../translations/i18n';
import { getAppDownloadUrl } from '../utils/syncErrors';
import { promptAppUpdateRequired } from '../utils/version';

/**
 * The one place that tells the user the server refused to sync because this
 * app is too old (HTTP 426). Mounted once at the app root and subscribed to
 * every sync manager, so the prompt appears whichever path started the sync —
 * auto-sync, reconnect, lookup refresh or the sync screen — even when that
 * path swallows the error. promptAppUpdateRequired shows one alert at a time.
 *
 * It translates through the i18n instance at prompt time rather than the
 * useTranslation hook: it sits at the app root, outside any Suspense
 * boundary, and the language loads asynchronously, so the hook would suspend
 * the whole app on a fresh install.
 */
const AppUpdateRequiredListener = () => {
  useEffect(
    () =>
      WatermelonSyncManager.addGlobalSyncListener((status) => {
        if (status?.phase === SYNC_PHASE_UPDATE_REQUIRED) {
          promptAppUpdateRequired((key, options) => i18n.t(key, options), getAppDownloadUrl());
        }
      }),
    []
  );

  return null;
};

export default AppUpdateRequiredListener;
