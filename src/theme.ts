// "Brilliant iOS" palette: warm paper-white surfaces, charcoal text, crisp 2px borders.
export const colors = {
  bg: '#FAF9F6',
  surface: '#FFFFFF',
  surface2: '#F2F1EC',
  border: '#E5E4DF',
  borderStrong: '#D0CFC9',
  text: '#141413',
  muted: '#6E6D68',
  faint: '#A3A29D',
  lime: '#16A34A',
  limeInk: '#FFFFFF',
  cyan: '#2563EB',
  amber: '#F59E0B',
  red: '#DC2626',
  green: '#16A34A',
};

export const tierColors = {
  reach: '#2563EB',
  target: '#16A34A',
  safety: '#D97706',
} as const;

/** Answer feedback tints: solid border colour + soft background. */
export const answerFeedback = {
  correct: { border: '#16A34A', bg: '#F0FDF4' },
  wrong: { border: '#DC2626', bg: '#FEF2F2' },
} as const;

// Letter badges for answer options: pastel fill + solid border so they stay distinct without colour vision.
export const answerTiles = [
  { letter: 'A', bg: '#EEF2FF', border: '#6366F1', ink: '#3730A3' }, // indigo
  { letter: 'B', bg: '#ECFEFF', border: '#06B6D4', ink: '#155E75' }, // cyan
  { letter: 'C', bg: '#FFFBEB', border: '#F59E0B', ink: '#92400E' }, // amber
  { letter: 'D', bg: '#FFF1F2', border: '#F43F5E', ink: '#9F1239' }, // rose
] as const;

export const radius = { sm: 10, md: 16, lg: 20, pill: 999 };
