export type Palette = {
  bg: string;
  card: string;
  cardSoft: string;
  border: string;
  text: string;
  textSoft: string;
  muted: string;
  accent: string;
  accentText: string;
  accentTint: string;
  good: string;
  goodTint: string;
  danger: string;
  dangerTint: string;
  warn: string;
  warnTint: string;
  overlay: string;
};

export const light: Palette = {
  bg: '#F5F6FA',
  card: '#FFFFFF',
  cardSoft: '#EFF1F7',
  border: '#E1E4EE',
  text: '#141625',
  textSoft: '#353A52',
  muted: '#5F6580',
  accent: '#4F46E5',
  accentText: '#FFFFFF',
  accentTint: '#E9E8FD',
  good: '#0E8A5F',
  goodTint: '#E3F4EC',
  danger: '#B42318',
  dangerTint: '#FDECEA',
  warn: '#B45309',
  warnTint: '#FDF1E3',
  overlay: 'rgba(0,0,0,0.4)',
};

export const dark: Palette = {
  bg: '#0F1020',
  card: '#181A2E',
  cardSoft: '#202340',
  border: '#2C3052',
  text: '#EEF0FA',
  textSoft: '#C9CDE4',
  muted: '#959BBE',
  accent: '#8B8CF8',
  accentText: '#0B0B24',
  accentTint: '#2A2B5C',
  good: '#2FBF86',
  goodTint: '#173A2C',
  danger: '#F97066',
  dangerTint: '#3A1D1B',
  warn: '#F5A524',
  warnTint: '#3A2A12',
  overlay: 'rgba(0,0,0,0.6)',
};

/** Colours a user can pick for a subject. */
export const SUBJECT_COLORS = ['#4F46E5', '#2F6FED', '#0F9BB5', '#0E8A5F', '#6A9A1F', '#C08A00', '#E0701A', '#D63A6B', '#9B4DCA', '#5B6472'];

export const fonts = {
  urdu: 'Gulzar_400Regular',
  en: 'Inter_400Regular',
  enSemi: 'Inter_600SemiBold',
  enBold: 'Inter_700Bold',
};

export const APP_NAME = 'Mehnat';
export const CONTACT_EMAIL = 'datapips.app@gmail.com';
export const WEBSITE = 'datapips.net';
export const PRIVACY_URL = 'https://datapips.net/mehnat-privacy/';
export const PACKAGE = 'net.datapips.mehnat';
export const PLAY_URL = `https://play.google.com/store/apps/details?id=${PACKAGE}`;
export const APP_VERSION = '1.1.0';
