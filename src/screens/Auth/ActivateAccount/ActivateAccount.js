/**
 * First sign-in for an account an administrator created: the user types the
 * email the code was sent to, the 6-digit activation code and a password of
 * their own. On success they are signed in straight away; if that sign-in
 * cannot finish, they land on the sign-in screen with a success message.
 */
import React, { useContext, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { Button } from 'react-native-paper';
import { AuthContext } from '../../../providers/AuthProvider';
import {
  activateAccount,
  accountErrorKey,
  requestNewActivationCode,
} from '../../../services/accountService';
import {
  ACTIVATION_CODE_LENGTH,
  normalizeCode,
  normalizeEmail,
  validateActivation,
  validateEmailOnly,
} from '../../../utils/accountValidation';
import { logger } from '../../../utils/logger';
import {
  AUTH_MESSAGE_PARAMS,
  AuthBanner,
  AuthLayout,
  AuthLink,
  AuthTextField,
  LanguageSwitch,
  PasswordToggle,
} from '../components/AuthComponents';
import styles from '../components/authStyles';

const ActivateAccount = ({ navigation, route }) => {
  const { t } = useTranslation();
  const { login } = useContext(AuthContext);
  const codeRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  const [email, setEmail] = useState(route?.params?.email || '');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordHidden, setPasswordHidden] = useState(true);
  const [fieldErrors, setFieldErrors] = useState({});
  const [banner, setBanner] = useState(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const goToSignIn = () =>
    navigation.navigate('Login', {
      notice: 'auth_activation_success',
      identifier: normalizeEmail(email),
    });

  const onSubmit = async () => {
    const errors = validateActivation({ email, code, password, confirmPassword });
    setFieldErrors(errors);
    setBanner(null);
    if (Object.keys(errors).length) return;

    setLoading(true);
    const result = await activateAccount({ email, code, password });
    if (!result.ok) {
      logger.warn('ActivateAccount: refused', { code: result.code });
      setLoading(false);
      setBanner({ kind: 'error', key: accountErrorKey(result.code) });
      if (result.code === 'weak_password') passwordRef.current?.focus();
      return;
    }

    logger.info('ActivateAccount: account activated');
    let signedIn = false;
    try {
      signedIn = await login(normalizeEmail(email), password);
    } catch (error) {
      logger.warn('ActivateAccount: automatic sign-in failed', { message: error?.message });
    }
    // When sign-in succeeds the navigator swaps to the signed-in screens and
    // this one unmounts, so only touch state when it did not.
    if (!signedIn) {
      setLoading(false);
      goToSignIn();
    }
  };

  const onResend = async () => {
    const errors = validateEmailOnly({ email });
    setFieldErrors(errors);
    setBanner(null);
    if (Object.keys(errors).length) return;

    setResending(true);
    const result = await requestNewActivationCode({ email });
    setResending(false);
    setBanner(
      result.ok
        ? { kind: 'info', key: 'auth_new_code_sent' }
        : { kind: 'error', key: accountErrorKey(result.code) }
    );
  };

  return (
    <AuthLayout testID="activate-screen">
      <LanguageSwitch />

      <Text style={styles.title} accessibilityRole="header">
        {t('auth_activate_title')}
      </Text>
      <Text style={styles.subtitle}>{t('auth_activate_subtitle')}</Text>

      <AuthBanner
        kind={banner?.kind}
        message={banner ? t(banner.key, AUTH_MESSAGE_PARAMS) : ''}
        testID="activate-banner"
      />

      <AuthTextField
        label={t('email')}
        icon="email-outline"
        value={email}
        onChangeText={setEmail}
        error={fieldErrors.email}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
        returnKeyType="next"
        blurOnSubmit={false}
        onSubmitEditing={() => codeRef.current?.focus()}
        testID="activate-email"
      />
      <AuthTextField
        ref={codeRef}
        label={t('auth_activation_code')}
        hint={t('auth_activation_code_hint', AUTH_MESSAGE_PARAMS)}
        icon="key-outline"
        value={code}
        onChangeText={(value) => setCode(normalizeCode(value).replace(/\D/g, ''))}
        error={fieldErrors.code}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={ACTIVATION_CODE_LENGTH}
        returnKeyType="next"
        blurOnSubmit={false}
        onSubmitEditing={() => passwordRef.current?.focus()}
        testID="activate-code"
      />
      <AuthTextField
        ref={passwordRef}
        label={t('auth_new_password')}
        hint={t('auth_password_rule', AUTH_MESSAGE_PARAMS)}
        icon="lock-outline"
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password}
        secureTextEntry={passwordHidden}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="password-new"
        textContentType="newPassword"
        returnKeyType="next"
        blurOnSubmit={false}
        onSubmitEditing={() => confirmRef.current?.focus()}
        right={
          <PasswordToggle
            hidden={passwordHidden}
            onToggle={() => setPasswordHidden(!passwordHidden)}
          />
        }
        testID="activate-password"
      />
      <AuthTextField
        ref={confirmRef}
        label={t('auth_confirm_password')}
        icon="lock-check-outline"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        error={fieldErrors.confirmPassword}
        secureTextEntry={passwordHidden}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="password-new"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        testID="activate-confirm"
      />

      <Button
        mode="contained"
        onPress={onSubmit}
        loading={loading}
        disabled={loading || resending}
        style={styles.primaryButton}
        contentStyle={styles.primaryButtonContent}
        labelStyle={styles.primaryButtonLabel}
        buttonColor={styles.primaryButton.backgroundColor}
        accessibilityLabel={t('auth_activate_button')}
        testID="activate-submit"
      >
        {t('auth_activate_button')}
      </Button>

      <AuthLink
        label={t('auth_resend_code_link')}
        onPress={onResend}
        disabled={loading || resending}
        testID="activate-resend"
      />
      <AuthLink
        label={t('auth_back_to_sign_in')}
        onPress={() => navigation.navigate('Login', { identifier: normalizeEmail(email) })}
        testID="activate-back"
      />
    </AuthLayout>
  );
};

export default ActivateAccount;
