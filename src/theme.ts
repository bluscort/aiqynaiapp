import { useColorScheme } from 'react-native';

function palette(dark: boolean) {
  const accent = dark ? '#A5CCFA' : '#295986';
  const text = dark ? '#EDF5FF' : '#132D48';
  const muted = dark ? '#B4C7DF' : '#48627F';
  const tint = dark ? '#91BFFF26' : '#366EA51C';
  const border = dark ? '#A5C9F234' : '#3760892B';
  const green = dark ? '#83DBCD' : '#186961';
  const red = dark ? '#FFAEAE' : '#A43C4A';
  const correct = { border: green, bg: dark ? '#58B9B32C' : '#17827718' };
  const wrong = { border: red, bg: dark ? '#F48B9824' : '#C3496014' };
  return {
    dark, text, muted, accent, border, tint, green, red, correct, wrong,
    bg: dark ? '#101D31' : '#EAF2FC',
    surface: dark ? '#1B2B42' : '#F7FBFF',
    surface2: dark ? '#283B53' : '#DBE8F6',
    borderStrong: dark ? '#9DB9DB61' : '#4169904D',
    faint: dark ? '#9CB1CA' : '#546F8C',
    line: dark ? '#91B6E2' : '#3D638B',
    glass: dark ? 'rgba(48,70,99,0.64)' : 'rgba(255,255,255,0.57)',
    glint: dark ? '#E1F2FF59' : '#FFFFFFE6',
    primary: dark ? '#4176AA' : '#315F8C',
    primaryText: '#FFFFFF',
    veil: dark ? '#101D3199' : '#EAF2FC99',
    overlay: dark ? '#040C1CA8' : '#10253E61',
    // Semantic tints use the same hue except when marking a right or wrong answer.
    tiers: { reach: accent, target: text, safety: muted },
    answers: ['A','B','C','D'].map(letter => ({letter, bg: tint, border, ink: accent})),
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
