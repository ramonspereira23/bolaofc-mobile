// Dynamic config: `app.json` remains the source of truth.
// Associated Domains require a development signing identity even for the iOS Simulator.
// Local `npm run ios` sets EXPO_NO_IOS_ASSOCIATED_DOMAINS=1 so `expo run:ios` works without an Apple dev cert.
// EAS builds omit that env var, so Universal Links stay enabled in store/TestFlight builds.
const base = require('./app.json');

module.exports = function appConfig() {
  const expo = { ...base.expo };
  const ios = expo.ios ? { ...expo.ios } : {};
  if (process.env.EXPO_NO_IOS_ASSOCIATED_DOMAINS === '1') {
    delete ios.associatedDomains;
  }
  return { expo: { ...expo, ios } };
};
