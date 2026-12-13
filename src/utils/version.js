import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Alert, Linking } from 'react-native';
import { logger } from './logger';

export const getAppVersion = () => Constants.expoConfig?.version || '1.0.0';
export const getBuildNumber = () =>
  Constants.expoConfig?.extra?.buildNumber || Constants.expoConfig?.android?.versionCode || 1;
export const getRuntimeVersion = () => Constants.expoConfig?.runtimeVersion || getAppVersion();

export const getVersionDisplay = () => `v${getAppVersion()}`;

/**
 * Header every request to the eGRM server carries, so the server can refuse
 * to sync with an app too old to handle what it sends (EGRM Settings >
 * Minimum App Version). The server answers such an app with HTTP 426.
 */
export const APP_VERSION_HEADER = 'X-App-Version';
export const appVersionHeaders = () => ({ [APP_VERSION_HEADER]: getAppVersion() });

/**
 * Silently pull and apply an OTA update at cold start.
 *
 * Called before the user has any work in progress, so applying immediately is
 * safe and needs no prompt — this is what makes an APK installed from the
 * portal self-update the first time it runs online. Returns true when an
 * update was applied (the app reloads, so callers rarely observe it).
 */
export const applyUpdateOnStartup = async () => {
  if (__DEV__) return false;

  try {
    const update = await Updates.checkForUpdateAsync();
    if (!update.isAvailable) return false;

    await Updates.fetchUpdateAsync();
    logger.info('OTA update fetched at startup, reloading');
    await Updates.reloadAsync();
    return true;
  } catch (e) {
    // Offline or unreachable update server: keep running the current bundle.
    logger.warn('Startup update check failed', e);
    return false;
  }
};

/**
 * Interactive update check for use once the app is in the user's hands, where
 * an unannounced reload could discard in-progress input.
 */
export const checkForUpdates = async (t) => {
  if (__DEV__) return;

  try {
    const update = await Updates.checkForUpdateAsync();
    if (update.isAvailable) {
      Alert.alert(t('update_available'), t('update_available_message'), [
        { text: t('later'), style: 'cancel' },
        {
          text: t('update_now'),
          onPress: async () => {
            try {
              await Updates.fetchUpdateAsync();
              await Updates.reloadAsync();
            } catch (e) {
              logger.error('Failed to fetch update', e);
            }
          },
        },
      ]);
    }
  } catch (e) {
    logger.warn('Update check failed', e);
  }
};

let updatePromptVisible = false;

/**
 * The server refused to sync because this app is below EGRM Settings >
 * Minimum App Version (HTTP 426). Shows a prompt that cannot be dismissed by
 * tapping outside it: "Update now" first tries an OTA update (which also
 * raises the reported version), and otherwise opens the download page.
 * Unsent work stays on the phone and syncs after the update.
 */
export const promptAppUpdateRequired = (t, downloadUrl) => {
  if (updatePromptVisible) return;
  updatePromptVisible = true;

  const openDownloadPage = () =>
    Linking.openURL(downloadUrl).catch((e) => logger.warn('Could not open download page', e));

  const updateNow = async () => {
    updatePromptVisible = false;
    try {
      if (!__DEV__) {
        const update = await Updates.checkForUpdateAsync();
        if (update.isAvailable) {
          await Updates.fetchUpdateAsync();
          await Updates.reloadAsync();
          return;
        }
      }
    } catch (e) {
      logger.warn('OTA update for a required version failed', e);
    }
    openDownloadPage();
  };

  Alert.alert(
    t('update_required_title'),
    t('sync_error_update_required', { url: downloadUrl }),
    [{ text: t('update_now'), onPress: updateNow }],
    { cancelable: false }
  );
};
