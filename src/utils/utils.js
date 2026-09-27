/**
 * `citizen_type` mirrors the GRM Issue Select field on the backend, so the
 * stored value is always one of these strings - never a positional index.
 */
export const CITIZEN_TYPE = {
  VISIBLE: 'Visible',
  CONFIDENTIAL: 'Confidential',
  ON_BEHALF_INDIVIDUAL: 'On behalf of Individual',
  ON_BEHALF_ORGANIZATION: 'On behalf of Organization',
};

const CITIZEN_TYPE_LABEL_KEYS = {
  [CITIZEN_TYPE.VISIBLE]: 'citizen_type_visible',
  [CITIZEN_TYPE.CONFIDENTIAL]: 'citizen_type_confidential',
  [CITIZEN_TYPE.ON_BEHALF_INDIVIDUAL]: 'citizen_type_on_behalf_individual',
  [CITIZEN_TYPE.ON_BEHALF_ORGANIZATION]: 'citizen_type_on_behalf_organization',
};

/**
 * Translate a stored `citizen_type` into a human-readable label.
 * Returns null for an unknown or missing value so callers can pick a fallback.
 */
export const getCitizenTypeLabel = (citizenType, t) => {
  const key = CITIZEN_TYPE_LABEL_KEYS[citizenType];
  return key ? t(key) : null;
};
