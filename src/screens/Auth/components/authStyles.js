import { StyleSheet } from 'react-native';
import { colors } from '../../../utils/colors';

// Darker than colors.error so error text stays readable on white (WCAG AA).
export const ERROR_TEXT_COLOR = '#b3261e';
export const SUCCESS_TEXT_COLOR = '#0f6e4a';
export const LINK_COLOR = '#127a56';

export default StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: 'white',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  title: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 22,
    lineHeight: 30,
    color: '#333333',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 6,
  },
  subtitle: {
    fontFamily: 'Poppins_400Regular',
    fontSize: 14,
    lineHeight: 20,
    color: '#555555',
    textAlign: 'center',
    marginBottom: 20,
  },
  field: {
    marginBottom: 12,
  },
  input: {
    backgroundColor: 'white',
    fontSize: 15,
  },
  fieldError: {
    color: ERROR_TEXT_COLOR,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  fieldHint: {
    color: '#555555',
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  banner: {
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  bannerError: {
    backgroundColor: '#fdecea',
  },
  bannerSuccess: {
    backgroundColor: '#e6f6ef',
  },
  bannerInfo: {
    backgroundColor: '#eef4fb',
  },
  bannerText: {
    fontSize: 14,
    lineHeight: 20,
  },
  primaryButton: {
    marginTop: 8,
    borderRadius: 12,
    backgroundColor: colors.primary,
  },
  primaryButtonContent: {
    height: 48,
  },
  primaryButtonLabel: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 16,
    color: 'white',
  },
  link: {
    alignSelf: 'center',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  linkText: {
    color: LINK_COLOR,
    fontFamily: 'Poppins_500Medium',
    fontSize: 15,
    textAlign: 'center',
    textDecorationLine: 'underline',
  },
  linkRow: {
    marginTop: 16,
    alignItems: 'center',
  },
  linkLead: {
    color: '#555555',
    fontSize: 14,
    textAlign: 'center',
  },
  version: {
    textAlign: 'center',
    color: '#767676',
    fontSize: 12,
    marginTop: 24,
  },
  languageRow: {
    flexDirection: 'row',
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 22,
    overflow: 'hidden',
  },
  languageOption: {
    minHeight: 40,
    minWidth: 84,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  languageOptionSelected: {
    backgroundColor: colors.primary,
  },
  languageText: {
    fontSize: 14,
    color: LINK_COLOR,
  },
  languageTextSelected: {
    color: 'white',
    fontWeight: 'bold',
  },
});
