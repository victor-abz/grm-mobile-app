import { useCallback, useContext, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { AuthContext } from '../providers/AuthProvider';
import { shouldMaskCitizenIdentity } from '../utils/issueDetailUtils';

/**
 * Single source of truth for "may this viewer see who reported this issue?".
 *
 * Issues sync to the device by project and administrative region, not by
 * assignment, so an officer's device legitimately holds confidential issues
 * that belong to colleagues. Every screen that renders a citizen's name - or
 * offers a phone/WhatsApp shortcut to them - has to gate on the same rule, so
 * the rule lives here rather than being re-derived per screen.
 *
 * `assignee` and `reporter` hold the Frappe user id, which is the login name,
 * so the signed-in username is the value that actually compares. Screens are
 * not always given a userContext; without the credentials fallback the
 * comparison silently fails and every confidential issue is masked, including
 * for the officer assigned to resolve it.
 *
 * @param {object} [userContext] Optional user context supplied by the screen.
 */
export const useCitizenPrivacy = (userContext) => {
  const { t } = useTranslation();
  const { credentials } = useContext(AuthContext);

  const currentUserId = useMemo(
    () =>
      userContext?.user?.id ||
      userContext?.user?.name ||
      userContext?.user?.email ||
      credentials?.username,
    [userContext, credentials]
  );

  /** True when the citizen's identity must stay hidden from this viewer. */
  const isIdentityMasked = useCallback(
    (issue) => shouldMaskCitizenIdentity(issue, currentUserId),
    [currentUserId]
  );

  /** The citizen name to render, replaced by a placeholder when masked. */
  const maskCitizenName = useCallback(
    (issue, value, fallback = t('information_not_available')) =>
      isIdentityMasked(issue) ? t('confidential') : value || fallback,
    [isIdentityMasked, t]
  );

  return { currentUserId, isIdentityMasked, maskCitizenName };
};

export default useCitizenPrivacy;
