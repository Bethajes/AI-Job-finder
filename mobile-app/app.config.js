const fs = require('fs');

/** Adds to app.json what depends on the machine that builds the app. */
module.exports = ({ config }) => {
  if (['preview', 'production'].includes(process.env.EAS_BUILD_PROFILE)) {
    for (const name of ['EXPO_PUBLIC_API_URL', 'EXPO_PUBLIC_EMPLOYER_APP_URL']) {
      if (!process.env[name]) throw new Error(`Set ${name} in EAS: it is built into the app.`);
    }
  }
  // On EAS the variable holds the path of the uploaded file. Without the file
  // the app works, but gets no push messages.
  const services = process.env.GOOGLE_SERVICES_JSON ?? './google-services.json';
  if (!fs.existsSync(services)) return config;
  return { ...config, android: { ...config.android, googleServicesFile: services } };
};
