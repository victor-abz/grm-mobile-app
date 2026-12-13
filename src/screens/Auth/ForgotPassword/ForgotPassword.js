/**
 * Ask for a password-reset email. The answer is the same whether or not the
 * email has an account, so nobody can use this screen to find out who is
 * registered. The link in the email opens the web page where the new
 * password is chosen.
 */
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { Button } from 'react-native-paper';
import { accountErrorKey, requestPasswordReset } from '../../../services/accountService';
import { normalizeEmail, validateEmailOnly } from '../../../utils/accountValidation';
import {
  AUTH_MESSAGE_PARAMS,
  AuthBanner,
  AuthLayout,
  AuthLink,
  AuthTextField,
  LanguageSwitch,
} from '../components/AuthComponents';
import styles from '../components/authStyles';

const ForgotPassword = ({ navigation, route }) => {
  const { t } = useTranslation();
  const [email, setEmail] = useState(route?.params?.email || '');
  const [fieldErrors, setFieldErrors] = useState({});
  const [banner, setBanner] = useState(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    const errors = validateEmailOnly({ email });
    setFieldErrors(errors);
    setBanner(null);
    if (Object.keys(errors).length) return;

    setLoading(true);
    const result = await requestPasswordReset({ email });
    setLoading(false);
    setBanner(
      result.ok
        ? { kind: 'success', key: 'auth_reset_sent' }
        : { kind: 'error', key: accountErrorKey(result.code) }
    );
  };

  return (
    <AuthLayout testID="forgot-screen">
      <LanguageSwitch />

      <Text style={styles.title} accessibilityRole="header">
        {t('auth_forgot_title')}
      </Text>
      <Text style={styles.subtitle}>{t('auth_forgot_subtitle')}</Text>

      <AuthBanner
        kind={banner?.kind}
        message={banner ? t(banner.key, AUTH_MESSAGE_PARAMS) : ''}
        testID="forgot-banner"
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
        returnKeyType="send"
        onSubmitEditing={onSubmit}
        testID="forgot-email"
      />

      <Button
        mode="contained"
        onPress={onSubmit}
        loading={loading}
        disabled={loading}
        style={styles.primaryButton}
        contentStyle={styles.primaryButtonContent}
        labelStyle={styles.primaryButtonLabel}
        buttonColor={styles.primaryButton.backgroundColor}
        accessibilityLabel={t('auth_send_reset_button')}
        testID="forgot-submit"
      >
        {t('auth_send_reset_button')}
      </Button>

      <AuthLink
        label={t('auth_back_to_sign_in')}
        onPress={() => navigation.navigate('Login', { identifier: normalizeEmail(email) })}
        testID="forgot-back"
      />
    </AuthLayout>
  );
};

export default ForgotPassword;
