// Expo's defaults, plus one rule (ADR-326): `three` is bundled once. @react-three/fiber/native requires it and the
// app imports it, which would take its CommonJS and its ES build both; the 3D view would then hold two copies.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

config.resolver.resolveRequest = (context, moduleName, platform) =>
  context.resolveRequest(
    moduleName === 'three' ? { ...context, isESMImport: true } : context,
    moduleName,
    platform,
  );

module.exports = config;
