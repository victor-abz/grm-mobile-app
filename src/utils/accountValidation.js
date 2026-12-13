/**
 * Field checks for the sign-in, account activation and forgot-password
 * screens. Each check returns a translation key (or nothing), so the screens
 * stay in the user's language and the rules can be tested without React.
 */

/** Same floor as the server (egrm/api/activation.py MIN_PASSWORD_LENGTH). */
export const MIN_PASSWORD_LENGTH = 8;

/** Activation codes are 6 digits (GRM User Project Assignment). */
export const ACTIVATION_CODE_LENGTH = 6;

/** Wrong codes before the server locks the account (MAX_ACTIVATION_ATTEMPTS). */
export const MAX_ACTIVATION_ATTEMPTS = 5;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizeEmail = (value) => `${value ?? ''}`.trim();

/** Codes are often copied from an SMS with spaces ("123 456"). */
export const normalizeCode = (value) => `${value ?? ''}`.replace(/\s+/g, '');

export const isValidEmail = (value) => EMAIL_PATTERN.test(normalizeEmail(value));

export const isValidActivationCode = (value) =>
  new RegExp(`^\\d{${ACTIVATION_CODE_LENGTH}}$`).test(normalizeCode(value));

const emailError = (email) => {
  if (!normalizeEmail(email)) return 'auth_error_email_required';
  if (!isValidEmail(email)) return 'auth_error_email_invalid';
  return undefined;
};

/** Errors for the sign-in form, keyed by field. Empty object when valid. */
export const validateSignIn = ({ identifier, password }) => {
  const errors = {};
  if (!`${identifier ?? ''}`.trim()) errors.identifier = 'auth_error_identifier_required';
  if (!password) errors.password = 'auth_error_password_required';
  return errors;
};

/** Errors for the activation form, keyed by field. Empty object when valid. */
export const validateActivation = ({ email, code, password, confirmPassword }) => {
  const errors = {};
  const emailProblem = emailError(email);
  if (emailProblem) errors.email = emailProblem;

  if (!normalizeCode(code)) errors.code = 'auth_error_code_required';
  else if (!isValidActivationCode(code)) errors.code = 'auth_error_code_format';

  if (!password) errors.password = 'auth_error_password_required';
  else if (password.length < MIN_PASSWORD_LENGTH) errors.password = 'auth_error_password_short';

  if (!confirmPassword) errors.confirmPassword = 'auth_error_confirm_required';
  else if (password && confirmPassword !== password) {
    errors.confirmPassword = 'auth_error_password_mismatch';
  }
  return errors;
};

/** Errors for a form that only asks for an email (forgot password, resend). */
export const validateEmailOnly = ({ email }) => {
  const problem = emailError(email);
  return problem ? { email: problem } : {};
};
