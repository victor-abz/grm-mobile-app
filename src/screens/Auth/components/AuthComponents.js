/**
 * Building blocks shared by the sign-in, activation and forgot-password
 * screens: a scrolling layout that keeps the focused field above the
 * keyboard on small phones, a labelled text field with its error, a message
 * banner, a text link and the language switch.
 */
import React, { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ACTIVATION_CODE_LENGTH,
  MAX_ACTIVATION_ATTEMPTS,
  MIN_PASSWORD_LENGTH,
} from '../../../utils/accountValidation';
import { authInputColors, authTheme } from '../../../utils/authTheme';
import styles, { ERROR_TEXT_COLOR, SUCCESS_TEXT_COLOR } from './authStyles';

/** Values the auth messages interpolate ({{min}}, {{digits}}, {{attempts}}). */
export const AUTH_MESSAGE_PARAMS = {
  min: MIN_PASSWORD_LENGTH,
  digits: ACTIVATION_CODE_LENGTH,
  attempts: MAX_ACTIVATION_ATTEMPTS,
};

export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
  { code: 'rw', label: 'Kinyarwanda' },
];

/**
 * Screen frame. `withHeader` screens get their top inset from the stack
 * header; the sign-in screen has no header, so it keeps clear of the
 * status bar itself.
 */
export const AuthLayout = ({ children, testID, withHeader = true }) => (
  <SafeAreaView style={styles.scroll} edges={withHeader ? ['bottom'] : ['top', 'bottom']}>
    <KeyboardAvoidingView
      style={styles.scroll}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      testID={testID}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>
);

/** Three-way language switch; the choice is saved by the i18n detector. */
export const LanguageSwitch = () => {
  const { t, i18n } = useTranslation();
  const current = (i18n.language || '').slice(0, 2);
  return (
    <View
      style={styles.languageRow}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('auth_language_label')}
    >
      {LANGUAGES.map(({ code, label }) => {
        const selected = current === code;
        return (
          <Pressable
            key={code}
            onPress={() => i18n.changeLanguage(code)}
            style={[styles.languageOption, selected && styles.languageOptionSelected]}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={label}
            testID={`language-${code}`}
          >
            <Text style={[styles.languageText, selected && styles.languageTextSelected]}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

/**
 * Outlined text field with a visible label, an accessible name and its
 * error underneath. `error` is a translation key or empty.
 */
export const AuthTextField = forwardRef(
  ({ label, error, hint, icon, right, testID, style, ...inputProps }, ref) => {
    const { t } = useTranslation();
    const message = error ? t(error, AUTH_MESSAGE_PARAMS) : '';
    return (
      <View style={styles.field}>
        <TextInput
          ref={ref}
          mode="outlined"
          theme={authTheme}
          label={label}
          accessibilityLabel={label}
          accessibilityHint={message || hint || undefined}
          error={!!message}
          textColor={authInputColors.textColor}
          placeholderTextColor={authInputColors.placeholderColor}
          outlineColor="#8a8a8a"
          activeOutlineColor="#127a56"
          style={[styles.input, style]}
          left={icon ? <TextInput.Icon icon={icon} color={authInputColors.iconColor} /> : null}
          right={right}
          testID={testID}
          {...inputProps}
        />
        {message ? (
          <Text
            style={styles.fieldError}
            accessibilityLiveRegion="polite"
            testID={`${testID}-error`}
          >
            {message}
          </Text>
        ) : null}
        {!message && hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      </View>
    );
  }
);

/** The eye toggle shown on password fields. */
export const PasswordToggle = ({ hidden, onToggle }) => {
  const { t } = useTranslation();
  return (
    <TextInput.Icon
      icon={hidden ? 'eye-off-outline' : 'eye-outline'}
      color={authInputColors.iconColor}
      onPress={onToggle}
      forceTextInputFocus={false}
      accessibilityLabel={hidden ? t('auth_show_password') : t('auth_hide_password')}
    />
  );
};

const BANNER_STYLES = {
  error: [styles.bannerError, ERROR_TEXT_COLOR],
  success: [styles.bannerSuccess, SUCCESS_TEXT_COLOR],
  info: [styles.bannerInfo, '#1d3f66'],
};

/** A message above the form. Screen readers announce it when it appears. */
export const AuthBanner = ({ kind = 'info', message, testID }) => {
  if (!message) return null;
  const [boxStyle, color] = BANNER_STYLES[kind] || BANNER_STYLES.info;
  return (
    <View
      style={[styles.banner, boxStyle]}
      accessibilityRole={kind === 'error' ? 'alert' : 'text'}
      accessibilityLiveRegion="polite"
      testID={testID}
    >
      <Text style={[styles.bannerText, { color }]}>{message}</Text>
    </View>
  );
};

export const AuthLink = ({ label, onPress, testID, disabled }) => (
  <Pressable
    onPress={onPress}
    disabled={disabled}
    accessibilityRole="link"
    accessibilityLabel={label}
    style={styles.link}
    hitSlop={8}
    testID={testID}
  >
    <Text style={styles.linkText}>{label}</Text>
  </Pressable>
);
