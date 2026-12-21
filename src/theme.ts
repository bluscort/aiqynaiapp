import { useColorScheme } from 'react-native';

function palette(dark: boolean) {
  const accent = dark ? '#E5E5E4' : '#514941';
  const text = dark ? '#F5F5F4' : '#25221F';
  const muted = dark ? '#C0C0C2' : '#635D54';
  const tint = dark ? '#FFFFFF21' : '#6657441C';
  const border = dark ? '#FFFFFF24' : '#59463024';
  const green = dark ? '#83DBCD' : '#186961';
  const red = dark ? '#FFAEAE' : '#A43C4A';
  const correct = { border: green, bg: dark ? '#58B9B32C' : '#17827718' };
  const wrong = { border: red, bg: dark ? '#F48B9824' : '#C3496014' };
  return {
    dark,
    text,
    muted,
    accent,
    border,
    tint,
    green,
    red,
    correct,
    wrong,
    bg: dark ? '#212121' : '#F5EFE3',
    surface: dark ? '#313131' : '#FFFCF5',
    surface2: dark ? '#404041' : '#E5DCCD',
    borderStrong: dark ? '#FFFFFF4A' : '#58452F47',
    faint: dark ? '#ABABAF' : '#756A5C',
    line: dark ? '#BFBFBE' : '#695F53',
    glass: dark ? 'rgba(66,66,67,0.65)' : 'rgba(255,253,248,0.65)',
    glint: dark ? '#FFFFFF49' : '#FFFFFFE6',
    primary: dark ? '#F0F0F0' : '#3B3733',
    primaryText: dark ? '#1E1E1E' : '#FFFFFF',
    veil: dark ? '#212121C9' : '#F5EFE3C9',
    overlay: dark ? '#080808A6' : '#271D1461',
    // Semantic tints use the same hue except when marking a right or wrong answer.
    tiers: { reach: accent, target: text, safety: muted },
    answers: ['A', 'B', 'C', 'D'].map((letter) => ({ letter, bg: tint, border, ink: accent })),
  };
}

const light = palette(false);
const dark = palette(true);
export type Palette = typeof light;

export function useColors() {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Build each stylesheet once. OS appearance changes preserve screen and form state. */
export function themed<T>(make: (colors: Palette) => T) {
  const day = make(light);
  const night = make(dark);
  return function useStyles() {
    return useColorScheme() === 'dark' ? night : day;
  };
}

export const radius = { sm: 12, md: 18, lg: 24, pill: 999 };
