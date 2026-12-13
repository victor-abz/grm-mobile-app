/**
 * Calls made before anyone is signed in: activating an account with the code
 * an administrator sent, asking for a new code, and asking for a password
 * reset. All three are guest, rate-limited endpoints on the eGRM server.
 *
 * Every function resolves (never rejects) to `{ ok: true }` or
 * `{ ok: false, code }`, where `code` is one of ACCOUNT_ERROR_CODES. The
 * screens turn the code into a translated message with accountErrorKey().
 */
import { FrappeApp } from 'frappe-js-sdk';
import { FRAPPE_BASE_URL } from '../utils/constants';
import { isAppUpdateRequired } from '../utils/syncErrors';
import { appVersionHeaders } from '../utils/version';
import { normalizeCode, normalizeEmail } from '../utils/accountValidation';

export const ACTIVATE_METHOD = 'egrm.api.activation.activate_government_worker_limited';
export const RESEND_CODE_METHOD = 'egrm.api.activation.resend_activation_code_limited';
// Frappe's own reset: guest, POST only, rate-limited, and it answers the same
// whether or not the account exists. The email links to the web page where
// the new password is set.
export const RESET_PASSWORD_METHOD = 'frappe.core.doctype.user.user.reset_password';

export const ACCOUNT_ERROR_CODES = {
  invalid_code: 'auth_error_invalid_code',
  expired: 'auth_error_code_expired',
  suspended: 'auth_error_account_locked',
  weak_password: 'auth_error_weak_password',
  missing_fields: 'auth_error_missing_fields',
  rate_limited: 'auth_error_rate_limited',
  update_required: 'auth_error_update_required',
  network: 'auth_error_network',
  server_error: 'auth_error_server',
};

/** Translation key for an error code; unknown codes read as a server error. */
export const accountErrorKey = (code) =>
  ACCOUNT_ERROR_CODES[code] || ACCOUNT_ERROR_CODES.server_error;

/**
 * frappe-js-sdk only attaches httpStatus when the server answered. With no
 * answer (offline, DNS, timeout) it fails reading `error.response.data`, so
 * a missing status means the request never reached the server.
 */
export const isNetworkFailure = (error) => !error || typeof error.httpStatus !== 'number';

export const classifyRequestError = (error) => {
  if (isNetworkFailure(error)) return 'network';
  if (isAppUpdateRequired(error)) return 'update_required';
  if (error.httpStatus === 429 || error.exc_type === 'RateLimitExceededError')
    return 'rate_limited';
  return 'server_error';
};

/** A FrappeCall for guest requests; carries X-App-Version like every other client. */
export const createGuestCall = (baseUrl = FRAPPE_BASE_URL) =>
  new FrappeApp(baseUrl, undefined, undefined, appVersionHeaders()).call();

const post = async (call, method, params) => {
  try {
    const response = await (call || createGuestCall()).post(method, params);
    return { response };
  } catch (error) {
    return { failure: { ok: false, code: classifyRequestError(error) } };
  }
};

/**
 * Activate an account created by an administrator and set its password.
 * Wrong email and wrong code give the same `invalid_code`.
 */
export const activateAccount = async ({ email, code, password }, call) => {
  const { response, failure } = await post(call, ACTIVATE_METHOD, {
    email: normalizeEmail(email),
    activation_code: normalizeCode(code),
    new_password: password,
  });
  if (failure) return failure;

  const body = response?.message || {};
  if (body.success) return { ok: true };
  return {
    ok: false,
    code: ACCOUNT_ERROR_CODES[body.error_code] ? body.error_code : 'server_error',
  };
};

/** Ask for a fresh activation code by email. The answer is always neutral. */
export const requestNewActivationCode = async ({ email }, call) => {
  const { response, failure } = await post(call, RESEND_CODE_METHOD, {
    email: normalizeEmail(email),
  });
  if (failure) return failure;
  const body = response?.message || {};
  if (body.success) return { ok: true };
  return {
    ok: false,
    code: ACCOUNT_ERROR_CODES[body.error_code] ? body.error_code : 'server_error',
  };
};

/**
 * Ask Frappe to email a password-reset link. Success says nothing about
 * whether the account exists, and neither may the screen.
 */
export const requestPasswordReset = async ({ email }, call) => {
  const { failure } = await post(call, RESET_PASSWORD_METHOD, { user: normalizeEmail(email) });
  return failure || { ok: true };
};
