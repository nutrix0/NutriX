/**
 * Build-time config on top of app.json. The AdMob app id is compiled into the Android manifest, so it can't come
 * from the server: app.json carries Google's public TEST app id, and a real build sets ADMOB_ANDROID_APP_ID
 * (e.g. as an EAS environment variable). Test ids never show real ads or earn money.
 */
const ADMOB_PLUGIN = 'react-native-google-mobile-ads';

module.exports = ({ config }) => {
  const androidAppId = process.env.ADMOB_ANDROID_APP_ID;
  if (!androidAppId) return config;
  return {
    ...config,
    plugins: (config.plugins ?? []).map((plugin) =>
      Array.isArray(plugin) && plugin[0] === ADMOB_PLUGIN ? [ADMOB_PLUGIN, { ...plugin[1], androidAppId }] : plugin,
    ),
  };
};
