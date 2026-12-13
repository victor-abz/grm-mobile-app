import { describePushReasons, isRestrictedCategoryRejection } from '../syncErrors';

const t = (key) => `t:${key}`;

describe('push refusal codes', () => {
  it('matches on the code, whatever language the message is in', () => {
    expect(
      isRestrictedCategoryRejection('Ntushobora guhindura iki kibazo.', 'handler_role_required')
    ).toBe(true);
    expect(
      isRestrictedCategoryRejection("Vous n'avez pas l'autorisation.", 'permission_denied')
    ).toBe(true);
  });

  it('trusts a null code over English wording from a server that sends codes', () => {
    expect(
      isRestrictedCategoryRejection('You do not have permission to update this issue.', null)
    ).toBe(false);
    expect(isRestrictedCategoryRejection('Its issue was not saved.', 'something_else')).toBe(false);
  });

  it('falls back to the English wording when the server sent no codes', () => {
    expect(
      isRestrictedCategoryRejection('You do not have permission to update this issue.', undefined)
    ).toBe(true);
    expect(isRestrictedCategoryRejection('Server error', undefined)).toBe(false);
  });

  it('describes { message, code } reasons and plain strings alike', () => {
    expect(
      describePushReasons(
        [
          { message: 'Ntushobora guhindura iki kibazo.', code: 'handler_role_required' },
          { message: "Vous n'avez pas l'autorisation.", code: 'permission_denied' },
          { message: 'Its issue was not saved.', code: null },
          { message: 'You do not have permission to update this issue.' },
          'Category was deleted',
          null,
        ],
        t
      )
    ).toEqual([
      't:sync_error_restricted_category',
      'Its issue was not saved.',
      'Category was deleted',
    ]);
  });
});
