const { AndroidConfig, withAndroidColorsNight } = require('expo/config-plugins');

// Expo's adaptive launcher XML references @color/iconBackground in both modes.
module.exports = function withAndroidNightIcon(config, { backgroundColor }) {
  return withAndroidColorsNight(config, (mod) => {
    mod.modResults = AndroidConfig.Colors.assignColorValue(mod.modResults, {
      name: 'iconBackground',
      value: backgroundColor,
    });
    return mod;
  });
};
