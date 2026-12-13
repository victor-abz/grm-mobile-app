import { schemaMigrations, addColumns } from '@nozbe/watermelondb/Schema/migrations';

export default schemaMigrations({
  migrations: [
    {
      // The appeal screen and the issue-detail formatter both read an appeal
      // reason that the table never had a column for, so a citizen's stated
      // grounds for rejecting a resolution were dropped on write and blank on
      // read. Added as a migration rather than an edit to the v1 schema: an
      // installed handset keeps its existing issues instead of being reset.
      toVersion: 2,
      steps: [
        addColumns({
          table: 'grm_issues',
          columns: [{ name: 'appeal_reason', type: 'string', isOptional: true }],
        }),
      ],
    },
    {
      // Category routing fields the server now sends: which issue types a
      // category applies to (citizen form picks Type first, then Category),
      // the referral message shown after a sensitive (e.g. GBV) report, and
      // the project roles allowed to escalate / handle it. Types gain an
      // `escalates` flag. Added as columns so installed handsets keep data;
      // the next sync fills them in.
      toVersion: 3,
      steps: [
        addColumns({
          table: 'grm_issue_categories',
          columns: [
            { name: 'issue_types', type: 'string', isOptional: true },
            { name: 'referral_message', type: 'string', isOptional: true },
            { name: 'escalation_role', type: 'string', isOptional: true },
            { name: 'handler_role', type: 'string', isOptional: true },
          ],
        }),
        addColumns({
          table: 'grm_issue_types',
          columns: [{ name: 'escalates', type: 'boolean', isOptional: true }],
        }),
      ],
    },
  ],
});
