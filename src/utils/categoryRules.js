/**
 * Category rules shared by the sync layer, the lookup layer and the screens.
 *
 * Kept free of React, WatermelonDB and i18n imports so it can be used from
 * anywhere (and unit-tested in plain Node).
 *
 * 1. Issue types per category
 *    The server sends `issue_types` for a category either as an array
 *    (`egrm.api.lookup.categories`) or as a comma-joined string
 *    (`egrm.api.sync.pull_changes`). The device stores it as a JSON-encoded
 *    array string in `grm_issue_categories.issue_types`. An empty list means
 *    the category applies to every type (same rule as
 *    `category_policy.category_applies_to_type` on the server).
 *
 * 2. Restricted categories (e.g. GBV), mirroring egrm.services.category_policy
 *    - `handler_role` set: only holders of that project role in the issue's
 *      project, and System Managers, may see or act on the issue. Assignees
 *      without the role and supervisors are kept out.
 *    - otherwise `confidentiality_level` = Confidential: the assignee, holders
 *      of the category's `escalation_role` in the issue's project, and the
 *      supervisor roles in BYPASS_ROLES.
 *    In both cases an issue still waiting on this phone to be sent stays
 *    visible to the person who recorded it (the server lets them file it).
 *    The server is the authority: `pull_changes` already drops issues the
 *    user may not open, and `push_changes` rejects updates to them. The device
 *    repeats the rule only to hide issues it still holds locally and to
 *    disable actions early. When the device cannot tell who the user is or
 *    what roles they hold, it does not hide anything and leaves the decision
 *    to the server.
 */

// Frappe roles that open every confidential issue (egrm/server_scripts/grm_issue_permissions.py).
export const BYPASS_ROLES = ['System Manager', 'GRM Platform Administrator', 'GRM Supervise'];

// Frappe roles never kept out by a handler role (category_policy.HANDLER_BYPASS_ROLES).
export const HANDLER_BYPASS_ROLES = ['System Manager'];

export const CONFIDENTIAL = 'Confidential';

const raw = (record) => (record && record._raw) || record || {};

/**
 * Read a category's issue types as an array of type ids.
 * Accepts an array, a JSON array string, a comma-joined string, or nothing.
 */
export const parseIssueTypes = (value) => {
  if (value === null || value === undefined) return [];
  if (Array.isArray(value)) {
    return value
      .map((item) => (item && typeof item === 'object' ? item.issue_type || item.name : item))
      .filter((item) => typeof item === 'string' && item.trim() !== '')
      .map((item) => item.trim());
  }
  if (typeof value !== 'string') return [];

  const text = value.trim();
  if (text === '') return [];

  if (text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text);
      return Array.isArray(parsed) ? parseIssueTypes(parsed) : [];
    } catch (error) {
      // Not valid JSON: fall through and treat it as a comma-joined list.
    }
  }

  return text
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '' && item !== '[' && item !== ']');
};

/** Encode issue types for the `issue_types` string column (always a JSON array). */
export const encodeIssueTypes = (value) => JSON.stringify(parseIssueTypes(value));

/** Issue types of a category record (model, raw row or processed object). */
export const getCategoryIssueTypes = (category) => {
  if (!category) return [];
  if (Array.isArray(category.issueTypesList)) return category.issueTypesList;
  const data = raw(category);
  return parseIssueTypes(data.issue_types !== undefined ? data.issue_types : category.issue_types);
};

/** True when the category may be used with the issue type. */
export const categoryAppliesToType = (category, issueTypeId) => {
  if (!category) return false;
  if (!issueTypeId) return true;
  const allowed = getCategoryIssueTypes(category);
  return allowed.length === 0 || allowed.includes(issueTypeId);
};

/** Categories offered for the issue type (all of them when no type is chosen). */
export const filterCategoriesByType = (categories, issueTypeId) => {
  if (!Array.isArray(categories)) return [];
  if (!issueTypeId) return categories;
  return categories.filter((category) => categoryAppliesToType(category, issueTypeId));
};

/**
 * Normalize category rows coming down in a sync pull so the `issue_types`
 * string column always holds a JSON array (WatermelonDB would otherwise store
 * an array sent to a string column as an empty value).
 */
export const normalizeCategoryRows = (rows) => {
  if (!Array.isArray(rows)) return rows;
  return rows.map((row) => {
    if (!row || typeof row !== 'object' || !('issue_types' in row)) return row;
    return { ...row, issue_types: encodeIssueTypes(row.issue_types) };
  });
};

/** The category's handler role (only its holders may handle the issue), or null. */
export const getHandlerRole = (category) => {
  const data = raw(category);
  return data.handler_role || category?.handlerRole || null;
};

const isConfidential = (category) => {
  const data = raw(category);
  return (data.confidentiality_level || category?.confidentialityLevel) === CONFIDENTIAL;
};

/**
 * The project role that opens issues in this category, or null when the
 * category is not restricted by role: the handler role when set, otherwise
 * the escalation role of a confidential category.
 */
export const getRestrictingRole = (category) => {
  if (!category) return null;
  const handler = getHandlerRole(category);
  if (handler) return handler;
  if (isConfidential(category)) {
    return raw(category).escalation_role || category?.escalationRole || null;
  }
  return null;
};

/** True when issues in the category are limited to some users. */
export const isRestrictedCategory = (category) =>
  Boolean(category) && (Boolean(getHandlerRole(category)) || isConfidential(category));

const userIdOf = (userContext) => {
  const user = userContext?.user || {};
  return user.id || user.name || user.email || null;
};

const hasAnyRole = (userContext, roles) => {
  const userRoles = userContext?.user?.roles;
  if (!Array.isArray(userRoles)) return false;
  return userRoles.some((role) => roles.includes(role));
};

/** True when the user holds a Frappe role that opens every confidential issue. */
export const hasBypassRole = (userContext) => hasAnyRole(userContext, BYPASS_ROLES);

/** True when the user is never kept out by a handler role. */
export const hasHandlerBypassRole = (userContext) => hasAnyRole(userContext, HANDLER_BYPASS_ROLES);

/** True when the user is never kept out of an issue in this category. */
const bypassesCategory = (category, userContext) =>
  getHandlerRole(category) ? hasHandlerBypassRole(userContext) : hasBypassRole(userContext);

/** Projects in which the user holds `role` (from activated assignments). */
export const projectsWithRole = (userContext, role) => {
  if (!role || !Array.isArray(userContext?.assignments)) return [];
  return userContext.assignments
    .filter((assignment) => assignment && assignment.role === role)
    .map((assignment) => assignment.project?.id || assignment.project)
    .filter((project) => typeof project === 'string' && project !== '');
};

/**
 * Whether the device knows enough about the user to apply the rule.
 * Without a user id, a role list and an assignment list it does not hide
 * anything and relies on the server.
 */
export const canEvaluateRoles = (userContext) =>
  Boolean(
    userContext &&
      userIdOf(userContext) &&
      Array.isArray(userContext.user?.roles) &&
      Array.isArray(userContext.assignments)
  );

const indexCategories = (categories) => {
  const byId = new Map();
  (categories || []).forEach((category) => {
    const data = raw(category);
    const id = data.id || category?.id;
    if (id) byId.set(id, category);
  });
  return byId;
};

/**
 * Whether the user may see and act on an issue, given its category.
 * Mirrors category_policy.is_handler (handler role) and
 * category_policy.can_view_confidential (confidential category).
 */
export const canAccessIssue = (issue, category, userContext, currentUserId = null) => {
  if (!issue || !category || !isRestrictedCategory(category)) return true;
  if (!canEvaluateRoles(userContext)) return true;
  if (bypassesCategory(category, userContext)) return true;

  const data = raw(issue);
  // Still waiting on this phone to be sent: the recorder may finish filing it.
  // This lasts only until the push: the server submits pushed issues, so after
  // that a recorder without the role loses access on the server too, and the
  // next pull (and this check, now that _status is 'synced') hides it here.
  if (data._status === 'created') return true;

  const handler = getHandlerRole(category);
  if (!handler) {
    const userId = currentUserId || userIdOf(userContext);
    if (userId && data.assignee === userId) return true;
  }

  const role = getRestrictingRole(category);
  if (!role) return false;
  return projectsWithRole(userContext, role).includes(data.project);
};

/** Drop issues the user may not open. Returns the input unchanged when it cannot decide. */
export const filterAccessibleIssues = (issues, categories, userContext, currentUserId = null) => {
  if (!Array.isArray(issues)) return [];
  if (!canEvaluateRoles(userContext)) return issues;
  const byId = indexCategories(categories);
  if (byId.size === 0) return issues;
  return issues.filter((issue) =>
    canAccessIssue(issue, byId.get(raw(issue).category), userContext, currentUserId)
  );
};

/**
 * Describe the rule as data for a WatermelonDB query: which restricted
 * categories are hidden by default, where the user may still open them, and
 * in which of them being the assignee is enough (confidential categories
 * without a handler role). Returns null when nothing needs to be hidden.
 *
 * @returns {null | { restricted: string[], allowed: Array<{category: string, projects: string[]}>, assigneeCategories: string[], userId: string }}
 */
export const getIssueVisibilityRule = (categories, userContext, currentUserId = null) => {
  if (!canEvaluateRoles(userContext)) return null;
  const restricted = [];
  const allowed = [];
  const assigneeCategories = [];
  (categories || []).forEach((category) => {
    if (!isRestrictedCategory(category) || bypassesCategory(category, userContext)) return;
    const id = raw(category).id || category?.id;
    if (!id) return;
    restricted.push(id);
    if (!getHandlerRole(category)) assigneeCategories.push(id);
    const projects = projectsWithRole(userContext, getRestrictingRole(category));
    if (projects.length > 0) allowed.push({ category: id, projects });
  });
  if (restricted.length === 0) return null;
  return {
    restricted,
    allowed,
    assigneeCategories,
    userId: currentUserId || userIdOf(userContext),
  };
};

/**
 * WatermelonDB conditions that apply a visibility rule inside a query, so
 * paginated lists and counts stay correct. `Q` is passed in to keep this file
 * free of database imports. Returns [] when nothing needs to be hidden.
 */
export const buildVisibilityConditions = (Q, rule) => {
  if (!Q || !rule || !Array.isArray(rule.restricted) || rule.restricted.length === 0) return [];
  const branches = [
    Q.where('category', null),
    Q.where('category', Q.notIn(rule.restricted)),
    Q.where('_status', 'created'),
  ];
  const assigneeCategories = rule.assigneeCategories || [];
  if (rule.userId && assigneeCategories.length > 0) {
    branches.push(
      Q.and(Q.where('assignee', rule.userId), Q.where('category', Q.oneOf(assigneeCategories)))
    );
  }
  (rule.allowed || []).forEach(({ category, projects }) => {
    branches.push(Q.and(Q.where('category', category), Q.where('project', Q.oneOf(projects))));
  });
  return [Q.or(...branches)];
};
