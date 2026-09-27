/**
 * Turns a raw sync failure into something a citizen or a field officer can act
 * on. The underlying error still goes to the logger - only the screen copy is
 * translated, so a dropped connection no longer surfaces as "TypeError:
 * Network request failed".
 */

const NETWORK_HINTS = [
  'network request failed',
  'network error',
  'failed to fetch',
  'timeout',
  'timed out',
  'econnaborted',
  'econnrefused',
  'econnreset',
  'enotfound',
  'unable to resolve host',
  'no internet',
  'offline',
];

const AUTH_HINTS = ['401', '403', 'unauthorized', 'forbidden', 'authentication', 'not permitted'];

export const getSyncErrorMessage = (error, t) => {
  const raw = `${error?.message || ''}`.toLowerCase();

  if (NETWORK_HINTS.some((hint) => raw.includes(hint))) {
    return t('sync_error_offline');
  }

  if (AUTH_HINTS.some((hint) => raw.includes(hint))) {
    return t('sync_error_session_expired');
  }

  return t('sync_error_generic');
};
