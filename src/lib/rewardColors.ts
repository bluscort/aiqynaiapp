// Each row provides the two icon stops and a high-contrast number for either appearance.
export const starColor = { top: '#FFE568', base: '#F39A06', light: '#865000', dark: '#FFDA70' };
const inactive = { top: '#BABABB', base: '#848488', light: '#635D54', dark: '#C0C0C2' };
const flames = [
  { top: '#FFB238', base: '#FF570B', light: '#AD4304', dark: '#FFAE65' },
  { top: '#FF7961', base: '#EF283D', light: '#B92331', dark: '#FF9489' },
  { top: '#FF81BC', base: '#E52280', light: '#AB1463', dark: '#FF9CCB' },
  { top: '#BC95FF', base: '#7A40E9', light: '#7031B7', dark: '#CFADFF' },
  { top: '#6ACBFF', base: '#2074EF', light: '#125DA7', dark: '#86CCFF' },
  { top: '#50E3C2', base: '#00A08A', light: '#006E5D', dark: '#66E5CE' },
];

/** An unlit flame at zero. Every fifth day advances the palette, including day 30. */
export function streakColor(days: number) {
  return days > 0 ? flames[Math.floor(days / 5) % flames.length]! : inactive;
}

