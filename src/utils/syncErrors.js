/**
 * Turns a raw sync failure into something a citizen or a field officer can act
 * on. The underlying error still goes to the logger - only the screen copy is
 * translated, so a dropped connection no longer surfaces as "TypeError:
 * Network request failed".
 */

import { FRAPPE_BASE_URL } from './constants';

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

export const APP_UPDATE_REQUIRED = 'APP_UPDATE_REQUIRED';

/** The page the server and the portal point officers to for the latest app. */
export const getAppDownloadUrl = () => `${FRAPPE_BASE_URL || ''}/grm-portal/download`;

/**
 * The server refused to sync because this app is older than EGRM Settings >
 * Minimum App Version (HTTP 426, AppUpdateRequired). Unsent work stays on the
 * phone; it goes through once the app is updated.
 */
export class AppUpdateRequiredError extends Error {
  constructor(message) {
    super(message || 'App update required');
    this.name = 'AppUpdateRequiredError';
    this.code = APP_UPDATE_REQUIRED;
  }
}

export const isAppUpdateRequired = (error) =>
  error?.code === APP_UPDATE_REQUIRED ||
  error?.httpStatus === 426 ||
  error?.exc_type === 'AppUpdateRequired';

/**
 * The first message Frappe attached to an error response (frappe.throw puts
 * it in `_server_messages`, a JSON list of JSON objects), or null.
 */
export const getServerMessage = (error) => {
  try {
    const messages = JSON.parse(error?._server_messages || '[]');
    const first = messages.length ? JSON.parse(messages[0]) : null;
    return first?.message || null;
  } catch (parseError) {
    return null;
  }
};

export const getSyncErrorMessage = (error, t) => {
  if (isAppUpdateRequired(error)) {
    return t('sync_error_update_required', { url: getAppDownloadUrl() });
  }

  const raw = `${error?.message || ''}`.toLowerCase();

  if (NETWORK_HINTS.some((hint) => raw.includes(hint))) {
    return t('sync_error_offline');
  }

  if (AUTH_HINTS.some((hint) => raw.includes(hint))) {
    return t('sync_error_session_expired');
  }

  return t('sync_error_generic');
};

// Stable reason codes the server sends with a push refusal, keyed by record id
// in the push response's `codes` (egrm.api.sync._push_failure_code):
// HandlerRoleError for a category with a handler role, or PermissionError on
// the issue. They do not depend on the user's language.
export const RESTRICTED_CATEGORY_CODES = ['handler_role_required', 'permission_denied'];

// Fallback for servers older than `codes`: the same refusals recognised by
// their English wording (egrm.api.sync._push_failure_message). The server
// translates its messages, so other wordings are shown as the server wrote them.
const RESTRICTED_CATEGORY_HINTS = [
  'permission to update this issue',
  'may handle issues in this category',
  'handler role',
  'handler_role',
  'restricted category',
  'confidential category',
];

/**
 * True when a push refusal means the user lacks the role for the issue.
 *
 * `code` is the record's entry in the response's `codes`: a string, or null
 * when a server that sends codes gave none for this record. Only when it is
 * undefined (an older server without `codes`) is the message text matched.
 */
export const isRestrictedCategoryRejection = (message, code) => {
  if (code !== undefined) return RESTRICTED_CATEGORY_CODES.includes(code);
  const raw = `${message || ''}`.toLowerCase();
  return RESTRICTED_CATEGORY_HINTS.some((hint) => raw.includes(hint));
};

/**
 * Screen copy for the server's push refusal reasons: role refusals become one
 * translated sentence, other reasons are shown as the server wrote them. Each
 * reason is either a message string or `{ message, code }`.
 */
export const describePushReasons = (reasons, t) => {
  if (!Array.isArray(reasons)) return [];
  const described = reasons
    .filter(Boolean)
    .map((reason) => (typeof reason === 'string' ? { message: reason } : reason))
    .filter((reason) => reason.message || reason.code)
    .map(({ message, code }) =>
      isRestrictedCategoryRejection(message, code) ? t('sync_error_restricted_category') : message
    )
    .filter(Boolean);
  return [...new Set(described)];
};
