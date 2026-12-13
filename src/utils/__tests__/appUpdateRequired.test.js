import { APP_UPDATE_REQUIRED, AppUpdateRequiredError, isAppUpdateRequired } from '../syncErrors';

// The repo has no react-native Jest preset, so the real module can't be
// parsed here. One shared stub survives jest.resetModules(), so the spies
// below see the calls made by each freshly required ../version.
const mockReactNative = {
  Alert: { alert: () => {} },
  Linking: { openURL: () => Promise.resolve(true) },
};
jest.mock('react-native', () => mockReactNative, { virtual: true });
const { Alert, Linking } = mockReactNative;

jest.mock('expo-constants', () => ({ expoConfig: { version: '1.0.0' } }));
jest.mock('expo-updates', () => ({
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
  reloadAsync: jest.fn(),
}));
jest.mock('../logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

describe('isAppUpdateRequired', () => {
  it('recognises the error code the sync manager throws', () => {
    expect(isAppUpdateRequired({ code: APP_UPDATE_REQUIRED })).toBe(true);
    expect(isAppUpdateRequired(new AppUpdateRequiredError('too old'))).toBe(true);
  });

  it('recognises HTTP 426 from the server', () => {
    expect(isAppUpdateRequired({ httpStatus: 426 })).toBe(true);
  });

  it("recognises Frappe's AppUpdateRequired exception type", () => {
    expect(isAppUpdateRequired({ exc_type: 'AppUpdateRequired' })).toBe(true);
  });

  it('is false for other failures and for nothing at all', () => {
    expect(isAppUpdateRequired({ httpStatus: 500, exc_type: 'ValidationError' })).toBe(false);
    expect(isAppUpdateRequired(new Error('Network request failed'))).toBe(false);
    expect(isAppUpdateRequired(null)).toBe(false);
    expect(isAppUpdateRequired(undefined)).toBe(false);
  });
});

describe('promptAppUpdateRequired', () => {
  let promptAppUpdateRequired;
  const t = (key) => key;

  beforeEach(() => {
    // A fresh module per test: the once-flag lives at module level.
    jest.resetModules();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    // eslint-disable-next-line global-require
    ({ promptAppUpdateRequired } = require('../version'));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows one undismissable alert however many syncs fail', () => {
    promptAppUpdateRequired(t, 'https://example.test/grm-portal/download');
    promptAppUpdateRequired(t, 'https://example.test/grm-portal/download');
    promptAppUpdateRequired(t, 'https://example.test/grm-portal/download');

    expect(Alert.alert).toHaveBeenCalledTimes(1);
    const [[title, , buttons, options]] = Alert.alert.mock.calls;
    expect(title).toBe('update_required_title');
    expect(buttons).toHaveLength(1);
    expect(options).toEqual({ cancelable: false });
  });

  it('can prompt again once the user has pressed "Update now"', async () => {
    jest.spyOn(Linking, 'openURL').mockResolvedValue(true);

    promptAppUpdateRequired(t, 'https://example.test/grm-portal/download');
    const [[, , [updateNow]]] = Alert.alert.mock.calls;
    await updateNow.onPress();
    promptAppUpdateRequired(t, 'https://example.test/grm-portal/download');

    expect(Alert.alert).toHaveBeenCalledTimes(2);
  });
});
