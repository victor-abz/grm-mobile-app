/**
 * The one screen a signed-out user sees: pick a language, sign in, or follow
 * a link to activate a new account or reset a forgotten password.
 *
 * Route params (all optional, set by the other auth screens):
 *   notice     - translation key of a success message to show on top
 *   identifier - email to prefill (after activation or a reset request)
 */
import React, { useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Text, View } from 'react-native';
import { Button } from 'react-native-paper';
import { AuthContext } from '../../../providers/AuthProvider';
import { validateSignIn } from '../../../utils/accountValidation';
import { logger } from '../../../utils/logger';
import { getVersionDisplay } from '../../../utils/version';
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

const logoSource = require('../../../../assets/egrm-logo.png');

const Login = ({ navigation, route }) => {
  const { t } = useTranslation();
  const { login } = useContext(AuthContext);
  const passwordRef = useRef(null);

  const [identifier, setIdentifier] = useState(route?.params?.identifier || '');
  const [password, setPassword] = useState('');
  const [passwordHidden, setPasswordHidden] = useState(true);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  const notice = route?.params?.notice;

  useEffect(() => {
    if (route?.params?.identifier) setIdentifier(route.params.identifier);
  }, [route?.params?.identifier]);

  const onSubmit = async () => {
    const errors = validateSignIn({ identifier, password });
    setFieldErrors(errors);
    setFormError('');
    if (Object.keys(errors).length) return;

    setLoading(true);
    logger.userAction('login_attempt', 'Login', { hasPassword: !!password });
    try {
      const success = await login(identifier.trim(), password);
      if (!success) {
        logger.warn('Login: Authentication failed', { reason: 'invalid_credentials' });
        setFormError('auth_error_invalid_credentials');
      }
    } catch (err) {
      logger.error('Login: no answer from the server', err);
      setFormError('auth_error_network');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout testID="login-screen" withHeader={false}>
      <LanguageSwitch />
      <Image
        source={logoSource}
        style={{ width: 88, height: 88, alignSelf: 'center', marginTop: 16, resizeMode: 'contain' }}
        accessibilityIgnoresInvertColors
        accessible={false}
      />

      <Text style={styles.title} accessibilityRole="header">
        {t('auth_sign_in_title')}
      </Text>
      <Text style={styles.subtitle}>{t('auth_sign_in_subtitle')}</Text>

      {notice && !formError ? (
        <AuthBanner kind="success" message={t(notice)} testID="login-notice" />
      ) : null}
      <AuthBanner
        kind="error"
        message={formError ? t(formError, AUTH_MESSAGE_PARAMS) : ''}
        testID="login-error"
      />

      <AuthTextField
        label={t('auth_identifier_label')}
        placeholder={t('auth_identifier_placeholder')}
        icon="account"
        value={identifier}
        onChangeText={setIdentifier}
        error={fieldErrors.identifier}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        keyboardType="email-address"
        returnKeyType="next"
        blurOnSubmit={false}
        onSubmitEditing={() => passwordRef.current?.focus()}
        testID="login-identifier"
      />
      <AuthTextField
        ref={passwordRef}
        label={t('password')}
        icon="lock-outline"
        value={password}
        onChangeText={setPassword}
        error={fieldErrors.password}
        secureTextEntry={passwordHidden}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={onSubmit}
        right={
          <PasswordToggle
            hidden={passwordHidden}
            onToggle={() => setPasswordHidden(!passwordHidden)}
          />
        }
        testID="login-password"
      />

      <View style={{ alignItems: 'flex-end' }}>
        <AuthLink
          label={t('auth_forgot_password_link')}
          onPress={() =>
            navigation.navigate('ForgotPassword', {
              email: identifier.includes('@') ? identifier.trim() : '',
            })
          }
          testID="login-forgot-link"
        />
      </View>

      <Button
        mode="contained"
        onPress={onSubmit}
        loading={loading}
        disabled={loading}
        style={styles.primaryButton}
        contentStyle={styles.primaryButtonContent}
        labelStyle={styles.primaryButtonLabel}
        buttonColor={styles.primaryButton.backgroundColor}
        accessibilityLabel={t('auth_sign_in_button')}
        testID="login-submit"
      >
        {t('auth_sign_in_button')}
      </Button>

      <View style={styles.linkRow}>
        <Text style={styles.linkLead}>{t('auth_first_time')}</Text>
        <AuthLink
          label={t('auth_activate_link')}
          onPress={() =>
            navigation.navigate('ActivateAccount', {
              email: identifier.includes('@') ? identifier.trim() : '',
            })
          }
          testID="login-activate-link"
        />
      </View>

      <Text style={styles.version}>{getVersionDisplay()}</Text>
    </AuthLayout>
  );
};

export default Login;
