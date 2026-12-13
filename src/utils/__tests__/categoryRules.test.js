import { Q } from '@nozbe/watermelondb';
import {
  buildVisibilityConditions,
  canAccessIssue,
  categoryAppliesToType,
  encodeIssueTypes,
  filterAccessibleIssues,
  filterCategoriesByType,
  getIssueVisibilityRule,
  getRestrictingRole,
  isRestrictedCategory,
  normalizeCategoryRows,
  parseIssueTypes,
} from '../categoryRules';

describe('parseIssueTypes', () => {
  it('reads every shape the server or the database can produce', () => {
    expect(parseIssueTypes(null)).toEqual([]);
    expect(parseIssueTypes(undefined)).toEqual([]);
    expect(parseIssueTypes('')).toEqual([]);
    expect(parseIssueTypes('   ')).toEqual([]);
    expect(parseIssueTypes(['T1', ' T2 ', '', null])).toEqual(['T1', 'T2']);
    expect(parseIssueTypes([{ issue_type: 'T1' }, { name: 'T2' }, {}])).toEqual(['T1', 'T2']);
    expect(parseIssueTypes('["T1","T2"]')).toEqual(['T1', 'T2']);
    expect(parseIssueTypes('T1, T2,,T3')).toEqual(['T1', 'T2', 'T3']);
    expect(parseIssueTypes('[broken')).toEqual(['[broken']);
    expect(parseIssueTypes('{"a":1}')).toEqual(['{"a":1}']);
    expect(parseIssueTypes(42)).toEqual([]);
    expect(parseIssueTypes({ issue_type: 'T1' })).toEqual([]);
  });

  it('encodes to a JSON array string that parses back', () => {
    expect(encodeIssueTypes('T1,T2')).toBe('["T1","T2"]');
    expect(encodeIssueTypes(null)).toBe('[]');
    expect(parseIssueTypes(encodeIssueTypes(['A', 'B']))).toEqual(['A', 'B']);
  });

  it('normalizes pulled category rows without touching other fields', () => {
    const rows = normalizeCategoryRows([
      { id: 'C1', issue_types: ['T1'], name: 'x' },
      { id: 'C2', issue_types: 'T1,T2' },
      { id: 'C3' },
    ]);
    expect(rows[0]).toEqual({ id: 'C1', issue_types: '["T1"]', name: 'x' });
    expect(rows[1].issue_types).toBe('["T1","T2"]');
    expect(rows[2]).toEqual({ id: 'C3' });
    expect(normalizeCategoryRows(undefined)).toBeUndefined();
  });
});

describe('filterCategoriesByType', () => {
  const categories = [
    { id: 'GBV', issue_types: ['GRIEVANCE'] },
    { id: 'INFO', issue_types: '["QUESTION"]' },
    { id: 'ANY', issue_types: [] },
    { id: 'RAW', _raw: { issue_types: 'GRIEVANCE,QUESTION' } },
  ];

  it('keeps categories linked to the type and those linked to no type', () => {
    expect(filterCategoriesByType(categories, 'GRIEVANCE').map((c) => c.id)).toEqual([
      'GBV',
      'ANY',
      'RAW',
    ]);
    expect(filterCategoriesByType(categories, 'QUESTION').map((c) => c.id)).toEqual([
      'INFO',
      'ANY',
      'RAW',
    ]);
    expect(filterCategoriesByType(categories, 'OTHER').map((c) => c.id)).toEqual(['ANY']);
  });

  it('returns everything without a type, and nothing for bad input', () => {
    expect(filterCategoriesByType(categories, null)).toHaveLength(4);
    expect(filterCategoriesByType(null, 'GRIEVANCE')).toEqual([]);
    expect(categoryAppliesToType(null, 'GRIEVANCE')).toBe(false);
  });
});

describe('restricted categories', () => {
  const gbv = { id: 'GBV', confidentiality_level: 'Confidential', escalation_role: 'GBV Officer' };
  const handled = { id: 'H', handler_role: 'Handler' };
  const open = { id: 'OPEN', confidentiality_level: 'Public' };
  const ctx = (roles = [], assignments = []) => ({
    user: { id: 'officer@example.org', roles },
    assignments,
  });

  it('finds the restricting role', () => {
    expect(getRestrictingRole(gbv)).toBe('GBV Officer');
    expect(getRestrictingRole(handled)).toBe('Handler');
    expect(getRestrictingRole(open)).toBeNull();
    expect(isRestrictedCategory(gbv)).toBe(true);
    expect(isRestrictedCategory({ id: 'C', confidentiality_level: 'Confidential' })).toBe(true);
    expect(isRestrictedCategory(open)).toBe(false);
  });

  it('applies the same rule as the server', () => {
    const issue = { id: 'I1', category: 'GBV', project: 'P1', assignee: 'someone@example.org' };
    const holder = ctx([], [{ project: { id: 'P1' }, role: 'GBV Officer' }]);
    const elsewhere = ctx([], [{ project: { id: 'P2' }, role: 'GBV Officer' }]);

    expect(canAccessIssue(issue, open, ctx())).toBe(true);
    expect(canAccessIssue(issue, gbv, ctx())).toBe(false);
    expect(canAccessIssue(issue, gbv, holder)).toBe(true);
    expect(canAccessIssue(issue, gbv, elsewhere)).toBe(false);
    expect(canAccessIssue(issue, gbv, ctx(['GRM Supervise']))).toBe(true);
    expect(canAccessIssue({ ...issue, assignee: 'officer@example.org' }, gbv, ctx())).toBe(true);
    expect(canAccessIssue({ _raw: { ...issue, _status: 'created' } }, gbv, ctx())).toBe(true);
  });

  it('lets only handler-role holders and System Managers open a handler-role category', () => {
    const issue = { category: 'H', project: 'P1', assignee: 'officer@example.org' };
    const holder = ctx([], [{ project: { id: 'P1' }, role: 'Handler' }]);
    expect(canAccessIssue(issue, handled, holder)).toBe(true);
    expect(canAccessIssue(issue, handled, ctx(['System Manager']))).toBe(true);
    // The assignee without the role and supervisors are kept out.
    expect(canAccessIssue(issue, handled, ctx())).toBe(false);
    expect(canAccessIssue(issue, handled, ctx(['GRM Supervise']))).toBe(false);
    // An issue still waiting on the phone stays visible to its recorder.
    expect(canAccessIssue({ ...issue, _status: 'created' }, handled, ctx())).toBe(true);

    const rule = getIssueVisibilityRule([gbv, handled], ctx(['GRM Supervise']));
    expect(rule.restricted).toEqual(['H']);
    expect(rule.assigneeCategories).toEqual([]);
    expect(buildVisibilityConditions(Q, rule)[0].conditions).toHaveLength(3);
  });

  it('hides nothing when the roles are unknown', () => {
    const issue = { category: 'GBV', project: 'P1' };
    expect(canAccessIssue(issue, gbv, null)).toBe(true);
    expect(canAccessIssue(issue, gbv, { user: { id: 'u' } })).toBe(true);
    expect(filterAccessibleIssues([issue], [gbv], null)).toEqual([issue]);
  });

  it('filters lists and builds a query rule', () => {
    const issues = [
      { id: 'a', category: 'GBV', project: 'P1' },
      { id: 'b', category: 'GBV', project: 'P2' },
      { id: 'c', category: 'OPEN', project: 'P2' },
      { id: 'd', category: null, project: 'P2' },
    ];
    const user = ctx([], [{ project: { id: 'P1' }, role: 'GBV Officer' }]);
    expect(filterAccessibleIssues(issues, [gbv, open], user).map((i) => i.id)).toEqual([
      'a',
      'c',
      'd',
    ]);

    const rule = getIssueVisibilityRule([gbv, open], user);
    expect(rule).toEqual({
      restricted: ['GBV'],
      allowed: [{ category: 'GBV', projects: ['P1'] }],
      assigneeCategories: ['GBV'],
      userId: 'officer@example.org',
    });
    expect(getIssueVisibilityRule([open], user)).toBeNull();
    expect(getIssueVisibilityRule([gbv], ctx(['System Manager']))).toBeNull();

    const conditions = buildVisibilityConditions(Q, rule);
    expect(conditions).toHaveLength(1);
    expect(conditions[0].type).toBe('or');
    expect(conditions[0].conditions).toHaveLength(5);
    expect(buildVisibilityConditions(Q, null)).toEqual([]);
  });
});
