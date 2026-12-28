// The release build shrinks the Java code with R8. Expo keeps the constructors of views that implement `ExpoView`;
// expo-gl's `GLView` does not, so its constructor was removed and the app closed when a 3D view opened.
const { withDangerousMod } = require('expo/config-plugins');
const { appendFileSync } = require('fs');
const path = require('path');

module.exports = (config) =>
  withDangerousMod(config, [
    'android',
    (mod) => {
      appendFileSync(
        path.join(mod.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro'),
        '\n-keep class expo.modules.gl.** { *; }\n',
      );
      return mod;
    },
  ]);
