module.exports = function (api) {
  api.cache(true);
  // babel-preset-expo adds the Reanimated / Worklets plugin automatically.
  return { presets: [require('expo/internal/babel-preset')] };
};
