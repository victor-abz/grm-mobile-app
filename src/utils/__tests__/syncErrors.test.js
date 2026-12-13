import { describePushReasons, isRestrictedCategoryRejection } from '../syncErrors';

describe('restricted-category push refusals', () => {
  const t = (key) => `t:${key}`;

  it('recognises the server refusal for an issue the user may not update', () => {
    expect(
      isRestrictedCategoryRejection(
        'You do not have permission to update this issue. Your changes stay on this phone.'
      )
    ).toBe(true);
    expect(
      isRestrictedCategoryRejection(
        'Only holders of the role GBV Officer may handle issues in this category. Your change was not saved.'
      )
    ).toBe(true);
    expect(isRestrictedCategoryRejection('Server error')).toBe(false);
    expect(isRestrictedCategoryRejection(null)).toBe(false);
  });

  it('replaces role refusals with one translated sentence and keeps the rest', () => {
    expect(
      describePushReasons(
        [
          'You do not have permission to update this issue. Your changes stay on this phone.',
          'You do not have permission to update this issue. Your changes stay on this phone!',
          'Category was deleted',
          '',
        ],
        t
      )
    ).toEqual(['t:sync_error_restricted_category', 'Category was deleted']);
    expect(describePushReasons(undefined, t)).toEqual([]);
  });
});
